using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;
namespace LootLockdown {
    public sealed class ClientApp:MonoBehaviour {
        public LocalProfile Profile {get;private set;}
        public Vector2 Joystick{get;set;}
        Camera cam;ClientUI ui;VaultRenderer vault;Snapshot snapshot;HeistAudio audioFx;readonly HashSet<int> heard=new();int audioMatch=-1;
        string token="",baseUrl="",queued="",queuedArena="",lobbySignature="",resultKey="",resultHost="";int seq,shoveSeq,abilitySeq,interactSeq,generation,failures;bool connecting;float toastUntil;
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot(){if(FindFirstObjectByType<ClientApp>()==null)new GameObject("Loot Lockdown").AddComponent<ClientApp>();}
        void Awake(){
            try{Profile=PlayerPrefs.HasKey("Loot.Profile")?JsonUtility.FromJson<LocalProfile>(PlayerPrefs.GetString("Loot.Profile"))??new LocalProfile():new LocalProfile();}catch{Profile=new LocalProfile();}
            Profile.skin=Mathf.Clamp(Profile.skin,0,5);Profile.unlocked|=1;
            Screen.orientation=ScreenOrientation.LandscapeLeft;Application.targetFrameRate=60;QualitySettings.vSyncCount=0;
            foreach(var c in FindObjectsByType<Camera>(FindObjectsSortMode.None))c.gameObject.SetActive(false);
            foreach(var l in FindObjectsByType<Light>(FindObjectsSortMode.None))l.gameObject.SetActive(false);
            var cgo=new GameObject("Vault Camera",typeof(Camera),typeof(AudioListener));cgo.transform.SetParent(transform,false);cam=cgo.GetComponent<Camera>();cam.orthographic=true;cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=VaultRenderer.C("182D33");cam.nearClipPlane=.1f;cam.farClipPlane=100;cam.transform.position=new(14,18,-21);cam.transform.LookAt(new Vector3(14,0,-9));
            var lgo=new GameObject("Sun",typeof(Light));lgo.transform.SetParent(transform,false);var light=lgo.GetComponent<Light>();light.type=LightType.Directional;light.intensity=1.2f;light.shadows=LightShadows.None;lgo.transform.rotation=Quaternion.Euler(55,-30,0);RenderSettings.ambientLight=VaultRenderer.C("B9CBC4");RenderSettings.ambientMode=UnityEngine.Rendering.AmbientMode.Flat;
            audioFx=gameObject.AddComponent<HeistAudio>();audioFx.Enabled=Profile.sound;vault=new VaultRenderer(transform,cam);ui=new ClientUI(transform,this);Home();
        }
        public void ToggleSound(){Profile.sound=!Profile.sound;audioFx.Enabled=Profile.sound;Save();ui.Help();}
        public void Save(){PlayerPrefs.SetString("Loot.Profile",JsonUtility.ToJson(Profile));PlayerPrefs.Save();}
        public void Home(){snapshot=null;Joystick=Vector2.zero;vault.Preview(Profile.skin);ui.Home();}
        public void Equip(int i,int price){if(i<0||i>5)return;if((Profile.unlocked&(1<<i))==0){if(Profile.coins<price)return;Profile.coins-=price;Profile.unlocked|=1<<i;}Profile.skin=i;Save();vault.Preview(i);ui.Skins();}
        void Notice(string n){ui.Notify(n);toastUntil=Time.unscaledTime+4f;}
        bool Configure(){
            if(!Uri.TryCreate(Profile.server,UriKind.Absolute,out var u)||!(u.Scheme=="http"||u.Scheme=="https")||string.IsNullOrWhiteSpace(u.Host)||!string.IsNullOrEmpty(u.UserInfo)){Notice("Enter a valid server URL, e.g. http://localhost:8080");return false;}
#if !UNITY_EDITOR && !DEVELOPMENT_BUILD
            if(u.Scheme!="https"){Notice("Release builds require an HTTPS server.");return false;}
#endif
            baseUrl=Profile.server.TrimEnd('/');return true;
        }
        IEnumerator Post(string url,Request obj,Action<Response,long,string> callback){
            using var r=new UnityWebRequest(url,"POST");r.uploadHandler=new UploadHandlerRaw(Encoding.UTF8.GetBytes(JsonUtility.ToJson(obj)));r.downloadHandler=new DownloadHandlerBuffer();r.SetRequestHeader("Content-Type","application/json");r.timeout=4;
            yield return r.SendWebRequest();Response parsed=null;
            try{if(!string.IsNullOrEmpty(r.downloadHandler.text))parsed=JsonUtility.FromJson<Response>(r.downloadHandler.text);}catch{}
            callback(parsed,r.responseCode,r.result==UnityWebRequest.Result.Success?null:r.error);
        }
        public void Create(bool practice){if(connecting||!Configure())return;StartCoroutine(Connect("create",new Request{name=Profile.name,skin=Profile.skin,practice=practice,arena=Profile.arena=="temple"?"temple":"vault"}));}
        public void Join(string code){if(connecting||!Configure())return;string c=(code??"").Trim().ToUpperInvariant();if(c.Length!=5){Notice("Enter a five-character code.");return;}StartCoroutine(Connect("join",new Request{name=Profile.name,skin=Profile.skin,code=c}));}
        IEnumerator Connect(string route,Request request){
            connecting=true;int g=++generation;Notice("Connecting to server…");Response data=null;string error=null;
            yield return Post(baseUrl+"/api/"+route,request,(a,b,c)=>{data=a;error=c;});connecting=false;
            if(g!=generation)yield break;
            if(data==null||data.snapshot==null||string.IsNullOrEmpty(data.token)){Notice(data?.error??error??"Could not connect.");yield break;}
            token=data.token;seq=shoveSeq=abilitySeq=interactSeq=failures=0;queued=queuedArena="";lobbySignature=resultKey=resultHost="";heard.Clear();audioMatch=-1;Accept(data.snapshot);Notice("Connected.");StartCoroutine(Poll(g));
        }
        Vector2 Movement(){
            float x=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
            float y=(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0)-(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0);
            var key=new Vector2(x,y);return key.sqrMagnitude>0?Vector2.ClampMagnitude(key,1):Joystick;
        }
        IEnumerator Poll(int gen){
            while(gen==generation&&!string.IsNullOrEmpty(token)){
                var direction=ui.ScreenName=="game"?Movement():Vector2.zero;
                var command=queued;var arena=queuedArena;queued=queuedArena="";
                var request=new Request{token=token,seq=++seq,dx=direction.x,dy=direction.y,shoveSeq=shoveSeq,abilitySeq=abilitySeq,interactSeq=interactSeq,command=command,arena=arena};
                Response resp=null;long status=0;string error=null;
                yield return Post(baseUrl+"/api/sync",request,(a,b,c)=>{resp=a;status=b;error=c;});if(gen!=generation)yield break;
                if(resp?.snapshot!=null){failures=0;Accept(resp.snapshot);}
                else if(status==401){Notice(resp?.error??"Session expired.");token="";Home();yield break;}
                else if(status==400){Notice(resp?.error??"Invalid action.");}
                else if(status!=429){failures++;if(failures==2)Notice("Connection interrupted; retrying.");if(failures>=5){token="";Home();Notice("Connection lost. Rejoin the room.");yield break;}}
                yield return new WaitForSecondsRealtime(failures>0?.4f:.09f);
            }
        }
        void Accept(Snapshot s){
            snapshot=s;
            if(audioMatch!=s.matchId){audioMatch=s.matchId;heard.Clear();}foreach(var ev in s.events??new EventData[0])if(heard.Add(ev.id)&&ev.actor==s.you)audioFx.Play(ev.kind);
            if(s.state=="lobby"){string sig=s.mapId+"|"+s.host+string.Join("|",s.players.Select(p=>p.id+":"+p.ready+":"+p.skin+":"+p.connected));if(ui.ScreenName!="lobby"||sig!=lobbySignature){lobbySignature=sig;ui.Lobby(s);}}
            else if(s.state=="countdown"||s.state=="playing"){vault.Apply(s);if(ui.ScreenName!="game")ui.Game();ui.UpdateGame(s);}
            else if(s.state=="results"){
                string key=s.code+":"+s.matchId+":"+s.you;bool newResult=resultKey!=key;
                if(newResult){resultKey=key;var p=s.results.FirstOrDefault(q=>q.id==s.you);if(p!=null){Profile.coins+=p.reward;Profile.matches++;Profile.wins+=p.won?1:0;Profile.best=Mathf.Max(Profile.best,p.secured);Save();}}
                if(newResult||resultHost!=s.host||ui.ScreenName!="results"){resultHost=s.host;ui.Results(s);}
            }
        }
        public void ToggleArenaPreference(){Profile.arena=Profile.arena=="temple"?"vault":"temple";Save();ui.Home();}
        public void ChangeArena(){if(snapshot==null||snapshot.state!="lobby"||snapshot.host!=snapshot.you)return;if(!string.IsNullOrEmpty(queued)){Notice("Please wait for the current action.");return;}queued="arena";queuedArena=snapshot.mapId=="temple"?"vault":"temple";}
        public void Queue(string command){if(string.IsNullOrEmpty(queued))queued=command;else Notice("Please wait for the current action.");}
        public void Shove(){shoveSeq++;}
        public void Ability(){abilitySeq++;}
        public void Interact(){interactSeq++;}
        public void AskLeave(){Leave();}
        public void Leave(){int gen=++generation;string old=token,url=baseUrl+"/api/leave";token="";queued=queuedArena="";Joystick=Vector2.zero;Home();if(!string.IsNullOrEmpty(old))StartCoroutine(Post(url,new Request{token=old},(_,_,_)=>{}));}
        public void PracticeAgain(){Leave();Create(true);}
        void Update(){
            ui.SafeArea();vault.Frame();vault.Update(Time.unscaledDeltaTime);
            if(toastUntil>0&&Time.unscaledTime>=toastUntil){ui.Notify("");toastUntil=0;}
            if(ui.ScreenName=="game"){if(Input.GetKeyDown(KeyCode.Space))Shove();if(Input.GetKeyDown(KeyCode.E))Ability();if(Input.GetKeyDown(KeyCode.F))Interact();if(Input.GetKeyDown(KeyCode.Escape))Leave();}
        }
        void OnApplicationPause(bool paused){if(paused){Joystick=Vector2.zero;Save();}}
        void OnApplicationQuit(){Save();}
    }
}
