using System;
using System.Linq;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.EventSystems;
namespace LootLockdown {
    public sealed class JoystickArea:MonoBehaviour,IPointerDownHandler,IDragHandler,IPointerUpHandler {
        public ClientApp app;Vector2 origin;int finger=int.MinValue;
        public void OnPointerDown(PointerEventData e){if(finger!=int.MinValue)return;finger=e.pointerId;origin=e.position;app.Joystick=Vector2.zero;}
        public void OnDrag(PointerEventData e){if(e.pointerId!=finger)return;var d=(e.position-origin)/Mathf.Max(50,Screen.height*.12f);app.Joystick=Vector2.ClampMagnitude(new(d.x,-d.y),1);}
        public void OnPointerUp(PointerEventData e){if(e.pointerId==finger){finger=int.MinValue;app.Joystick=Vector2.zero;}}
        void OnDisable(){if(app!=null)app.Joystick=Vector2.zero;finger=int.MinValue;}
    }
    public sealed class ClientUI {
        readonly ClientApp app;readonly RectTransform safe,layerRoot;RectTransform layer;Font font;Text toast;
        InputField nameField,serverField,codeField;
        Text value,weight,timer,phase,ranking,countdown,power,shove,extraction,notice;
        Button shoveButton,powerButton,switchButton;
        readonly Color ink=VaultRenderer.C("EFF5E9"),muted=VaultRenderer.C("A8C0BD"),gold=VaultRenderer.C("FFD36C"),mint=VaultRenderer.C("86E9B6"),dark=VaultRenderer.C("14282E"),panel=VaultRenderer.C("27464B");
        readonly Sprite round;
        public string ScreenName {get;private set;}
        public ClientUI(Transform root,ClientApp app){
            this.app=app;font=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            var texture=new Texture2D(48,48,TextureFormat.RGBA32,false);var pixels=new Color[48*48];
            for(int y=0;y<48;y++)for(int x=0;x<48;x++){float dx=Mathf.Max(0,Mathf.Abs(x-23.5f)-12),dy=Mathf.Max(0,Mathf.Abs(y-23.5f)-12);pixels[y*48+x]=new Color(1,1,1,Mathf.Clamp01(11.8f-Mathf.Sqrt(dx*dx+dy*dy)));}texture.SetPixels(pixels);texture.Apply();
            round=Sprite.Create(texture,new Rect(0,0,48,48),new(.5f,.5f),100,0,SpriteMeshType.FullRect,new Vector4(13,13,13,13));
            var o=new GameObject("Interface",typeof(RectTransform),typeof(Canvas),typeof(CanvasScaler),typeof(GraphicRaycaster));o.transform.SetParent(root,false);
            o.GetComponent<Canvas>().renderMode=RenderMode.ScreenSpaceOverlay;var scaler=o.GetComponent<CanvasScaler>();scaler.uiScaleMode=CanvasScaler.ScaleMode.ScaleWithScreenSize;scaler.referenceResolution=new(1920,1080);scaler.matchWidthOrHeight=.5f;
            safe=Rect(o.transform,"Safe area",0,0,1,1);layerRoot=Rect(safe,"Layer",0,0,1,1);
            toast=Label(safe,"",.18f,.015f,.64f,.065f,36,gold,TextAnchor.MiddleCenter,true);
            if(UnityEngine.Object.FindFirstObjectByType<EventSystem>()==null){var e=new GameObject("EventSystem",typeof(EventSystem),typeof(StandaloneInputModule));e.transform.SetParent(root,false);}
        }
        public void SafeArea(){var a=UnityEngine.Screen.safeArea;safe.anchorMin=new(a.xMin/Mathf.Max(1,UnityEngine.Screen.width),a.yMin/Mathf.Max(1,UnityEngine.Screen.height));safe.anchorMax=new(a.xMax/Mathf.Max(1,UnityEngine.Screen.width),a.yMax/Mathf.Max(1,UnityEngine.Screen.height));safe.offsetMin=safe.offsetMax=Vector2.zero;}
        RectTransform Rect(Transform root,string name,float x,float y,float w,float h){var g=new GameObject(name,typeof(RectTransform));g.transform.SetParent(root,false);var r=g.GetComponent<RectTransform>();r.anchorMin=new(x,y);r.anchorMax=new(x+w,y+h);r.offsetMin=r.offsetMax=Vector2.zero;return r;}
        Image Box(Transform root,string n,float x,float y,float w,float h,Color c,bool soft=true){var r=Rect(root,n,x,y,w,h);var i=r.gameObject.AddComponent<Image>();i.color=c;i.raycastTarget=false;if(soft){i.sprite=round;i.type=Image.Type.Sliced;}return i;}
        Text Label(Transform root,string text,float x,float y,float w,float h,int size,Color c,TextAnchor align=TextAnchor.MiddleCenter,bool bold=false){
            var r=Rect(root,"Label",x,y,w,h);var t=r.gameObject.AddComponent<Text>();t.font=font;t.text=text;t.color=c;t.fontSize=size;t.alignment=align;t.fontStyle=bold?FontStyle.Bold:FontStyle.Normal;t.resizeTextForBestFit=true;t.resizeTextMinSize=Mathf.Max(12,size/2);t.resizeTextMaxSize=size;t.raycastTarget=false;return t;
        }
        Button Btn(Transform root,string text,float x,float y,float w,float h,Action action,bool primary=false,bool enabled=true){
            var i=Box(root,text,x,y,w,h,primary?gold:panel);i.raycastTarget=true;var b=i.gameObject.AddComponent<Button>();b.targetGraphic=i;b.interactable=enabled;
            var cs=b.colors;cs.highlightedColor=VaultRenderer.C("A6D5C9");cs.pressedColor=VaultRenderer.C("82ADA4");cs.disabledColor=new Color(.45f,.5f,.5f);b.colors=cs;Label(i.transform,text,.04f,.07f,.92f,.86f,37,primary?dark:ink,TextAnchor.MiddleCenter,true);b.onClick.AddListener(()=>action?.Invoke());return b;
        }
        InputField Field(Transform root,string txt,float x,float y,float w,float h,int limit=120){
            var i=Box(root,"Input",x,y,w,h,VaultRenderer.C("20393E"));i.raycastTarget=true;
            var field=i.gameObject.AddComponent<InputField>();field.targetGraphic=i;field.characterLimit=limit;
            var t=Label(i.transform,txt,.04f,.06f,.92f,.88f,32,ink,TextAnchor.MiddleLeft);t.resizeTextForBestFit=false;t.fontSize=30;
            field.textComponent=t;field.text=txt;field.lineType=InputField.LineType.SingleLine;field.caretColor=gold;return field;
        }
        void Reset(string name){ScreenName=name;app.Joystick=Vector2.zero;if(layer!=null){layer.gameObject.SetActive(false);UnityEngine.Object.Destroy(layer.gameObject);}layer=Rect(layerRoot,name,0,0,1,1);toast.transform.SetAsLastSibling();}
        public void Notify(string message){toast.text=message;}
        public void Home(){
            Reset("home");Box(layer,"Menu",.035f,.08f,.47f,.84f,new Color(.06f,.15f,.18f,.95f));
            Label(layer,"LOOT",.06f,.73f,.42f,.16f,140,ink,TextAnchor.MiddleLeft,true);Label(layer,"LOCKDOWN",.06f,.63f,.42f,.12f,94,gold,TextAnchor.MiddleLeft,true);
            Label(layer,"Grab the gold. Escape before lockdown.",.06f,.57f,.42f,.06f,32,muted,TextAnchor.MiddleLeft);
            Label(layer,"RAIDER NAME",.06f,.51f,.4f,.04f,25,muted,TextAnchor.MiddleLeft,true);nameField=Field(layer,app.Profile.name,.06f,.43f,.42f,.07f,18);
            Label(layer,"SERVER URL",.06f,.38f,.4f,.04f,25,muted,TextAnchor.MiddleLeft,true);serverField=Field(layer,app.Profile.server,.06f,.30f,.42f,.07f);
            Btn(layer,"CREATE ROOM",.06f,.19f,.42f,.085f,()=>{ReadProfile();app.Create(false);},true);
            Btn(layer,"JOIN ROOM",.06f,.10f,.20f,.067f,()=>{ReadProfile();Join();});
            Btn(layer,"PRACTICE",.28f,.10f,.20f,.067f,()=>{ReadProfile();app.Create(true);});
            Box(layer,"Balance",.76f,.89f,.205f,.072f,dark);Label(layer,app.Profile.coins+" COINS",.765f,.89f,.18f,.072f,38,gold,TextAnchor.MiddleCenter,true);
            Btn(layer,"Arena: "+(app.Profile.arena=="temple"?"Sunstone Temple":"Golden Vault"),.60f,.20f,.365f,.08f,()=>{ReadProfile();app.ToggleArenaPreference();});
            Btn(layer,"Skins",.72f,.09f,.12f,.08f,()=>{ReadProfile();Skins();});Btn(layer,"Help",.853f,.09f,.112f,.08f,()=>{ReadProfile();Help();});
        }
        void ReadProfile(){if(nameField!=null)app.Profile.name=string.IsNullOrWhiteSpace(nameField.text)?"Raider":nameField.text.Trim();if(serverField!=null)app.Profile.server=serverField.text.Trim();app.Save();}
        public void Join(){
            Reset("join");Box(layer,"Overlay",0,0,1,1,new Color(.04f,.10f,.12f,.88f),false);
            Box(layer,"Dialog",.26f,.22f,.48f,.56f,dark);Label(layer,"Join a heist",.29f,.63f,.42f,.10f,72,ink,TextAnchor.MiddleCenter,true);
            Label(layer,"Enter your friend's 5-character room code.",.29f,.54f,.42f,.065f,32,muted);codeField=Field(layer,"",.33f,.43f,.34f,.10f,5);
            Btn(layer,"JOIN ROOM",.33f,.31f,.34f,.085f,()=>app.Join(codeField.text),true);Btn(layer,"Back",.33f,.235f,.34f,.06f,()=>app.Home());
        }
        public void Lobby(Snapshot s){
            Reset("lobby");Box(layer,"Overlay",0,0,1,1,new Color(.04f,.1f,.12f,.92f),false);Box(layer,"Card",.09f,.09f,.82f,.82f,dark);
            Label(layer,"PRIVATE HEIST",.13f,.80f,.74f,.075f,68,gold,TextAnchor.MiddleLeft,true);Btn(layer,"Leave",.77f,.805f,.11f,.06f,()=>app.Leave());
            Box(layer,"Room code",.13f,.39f,.31f,.36f,panel);Label(layer,"ROOM CODE",.15f,.65f,.27f,.07f,33,muted);Label(layer,s.code,.15f,.52f,.27f,.12f,84,gold,TextAnchor.MiddleCenter,true);
            Btn(layer,"Copy code",.16f,.43f,.25f,.07f,()=>{GUIUtility.systemCopyBuffer=s.code;Notify("Room code copied.");});
            Label(layer,s.map+" · Up to 6 players",.13f,.32f,.31f,.055f,30,muted);
            if(s.host==s.you)Btn(layer,"Change arena",.13f,.25f,.31f,.06f,()=>app.ChangeArena());
            bool host=s.host==s.you;var own=s.players.FirstOrDefault(p=>p.id==s.you);
            int i=0;foreach(var p in s.players){float y=.69f-i*.074f;Box(layer,"Raider",.48f,y,.39f,.063f,panel);Box(layer,"Avatar",.49f,y+.011f,.032f,.041f,VaultRenderer.Palette[Mathf.Clamp(p.skin,0,5)]);
                Label(layer,p.name+(p.id==s.you?" (you)":"")+(p.id==s.host?" ★":""),.53f,y,.21f,.063f,32,ink,TextAnchor.MiddleLeft,true);Label(layer,p.ready?"READY":"WAITING",.74f,y,.12f,.063f,26,p.ready?mint:muted,TextAnchor.MiddleRight,true);i++;}
            Btn(layer,own!=null&&own.ready?"Unready":"Ready",.13f,.15f,.31f,.085f,()=>app.Queue("ready"));
            bool canStart=host&&s.players.Count(p=>p.connected&&!p.bot)>=2&&s.players.Where(p=>p.connected&&!p.bot).All(p=>p.ready);
            if(host)Btn(layer,"START HEIST",.48f,.15f,.39f,.085f,()=>app.Queue("start"),true,canStart);
            else Label(layer,"Waiting for host",.48f,.15f,.39f,.085f,32,muted);
        }
        public void Game(){
            Reset("game");Box(layer,"Loot",.025f,.83f,.24f,.145f,dark);value=Label(layer,"0",.04f,.87f,.21f,.09f,73,gold,TextAnchor.MiddleLeft,true);weight=Label(layer,"",.04f,.835f,.21f,.045f,28,muted,TextAnchor.MiddleLeft);
            Box(layer,"Timer",.415f,.855f,.17f,.12f,dark);phase=Label(layer,"VAULT OPEN",.42f,.929f,.16f,.04f,27,muted);timer=Label(layer,"2:00",.42f,.86f,.16f,.07f,63,gold,TextAnchor.MiddleCenter,true);
            Box(layer,"Rankings",.76f,.72f,.215f,.255f,dark);ranking=Label(layer,"",.775f,.73f,.185f,.20f,27,ink,TextAnchor.UpperLeft,true);Btn(layer,"Leave",.88f,.93f,.085f,.037f,()=>app.AskLeave());
            countdown=Label(layer,"",.38f,.41f,.24f,.25f,170,gold,TextAnchor.MiddleCenter,true);
            notice=Label(layer,"",.26f,.78f,.48f,.05f,30,mint,TextAnchor.MiddleCenter,true);
            extraction=Label(layer,"",.32f,.18f,.36f,.085f,39,mint,TextAnchor.MiddleCenter,true);
            var drag=Box(layer,"Joystick",.025f,.065f,.46f,.60f,new Color(.2f,.4f,.4f,.015f),false);drag.raycastTarget=true;drag.gameObject.AddComponent<JoystickArea>().app=app;
            Label(layer,"DRAG TO MOVE",.04f,.04f,.25f,.045f,28,muted,TextAnchor.MiddleLeft,true);
            switchButton=Btn(layer,"SWITCH",.64f,.07f,.10f,.105f,()=>app.Interact());powerButton=Btn(layer,"ABILITY",.75f,.07f,.10f,.105f,()=>app.Ability());shoveButton=Btn(layer,"SHOVE",.86f,.07f,.115f,.105f,()=>app.Shove(),true);
            power=powerButton.GetComponentInChildren<Text>();shove=shoveButton.GetComponentInChildren<Text>();
        }
        public void UpdateGame(Snapshot s){
            if(ScreenName!="game")return;var p=s.players.FirstOrDefault(q=>q.id==s.you);if(p==null)return;
            value.text=(p.extracted?p.secured:p.value)+" LOOT";weight.text=p.weight+" / 32 WEIGHT · "+(p.weight>23?"HEAVY":p.weight>12?"LOADED":"LIGHT");
            int time=Mathf.CeilToInt(s.remaining);timer.text=(time/60)+":"+(time%60).ToString("00");phase.text=s.state=="countdown"?"GET READY":time<=20?"LOCKDOWN":"VAULT OPEN";
            ranking.text=string.Join("\n",s.players.Where(q=>q.connected).OrderByDescending(q=>q.extracted?q.secured:q.value).Take(6).Select(q=>q.name+(q.id==s.you?" •":"")+" "+(q.extracted?q.secured:q.value)));
            countdown.text=s.state=="countdown"?Mathf.Max(1,Mathf.CeilToInt(s.countdown)).ToString():"";
            power.text=string.IsNullOrEmpty(p.ability)?"ABILITY":p.ability.ToUpperInvariant();shove.text=p.shove>.05f?p.shove.ToString("0.0")+"s":"SHOVE";
            powerButton.interactable=!p.extracted&&!string.IsNullOrEmpty(p.ability)&&s.state=="playing";shoveButton.interactable=!p.extracted&&p.shove<.05f&&s.state=="playing";switchButton.interactable=!p.extracted&&s.switches.Any(q=>Vector2.Distance(new(q.x,q.y),new(p.x,p.y))<1.2f);
            extraction.text=p.extracted?"EXTRACTED · "+p.secured+" SECURED":p.gateProgress>0?"SECURING BAG  "+Mathf.RoundToInt(p.gateProgress/1.35f*100)+"%":"";
            notice.text=time<=20?"LOCKDOWN · Gate A closes at 0:10":s.rush==null||string.IsNullOrEmpty(s.rush.state)?"Collect loot · Green gates are extraction":s.rush.state=="waiting"?"SUNSTONE RUSH IN "+Mathf.CeilToInt(s.rush.seconds)+"s":s.rush.state=="loose"?"SUNSTONE RUSH · 160 loot at the altar":s.rush.state=="carried"?s.rush.name+" carries the Sunstone":"Sunstone secured";
        }
        public void Results(Snapshot s){
            Reset("results");Box(layer,"Overlay",0,0,1,1,new Color(.04f,.1f,.12f,.92f),false);Box(layer,"Result",.11f,.08f,.78f,.84f,dark);
            var own=s.results.FirstOrDefault(q=>q.id==s.you);Label(layer,own!=null&&own.won?"VAULT VICTOR":own!=null&&own.extracted?"ESCAPED!":"LOCKED OUT",.15f,.79f,.70f,.09f,76,gold,TextAnchor.MiddleLeft,true);
            Label(layer,"RANK               HUNTER                      SECURED                   STOLEN",.15f,.71f,.70f,.045f,28,muted,TextAnchor.MiddleLeft,true);
            int i=0;foreach(var q in s.results){float y=.64f-i*.066f;Box(layer,"Rank",.15f,y,.70f,.059f,q.won?VaultRenderer.C("575637"):panel);
                Label(layer,(q.rank>0?q.rank.ToString():"—"),.16f,y,.08f,.059f,35,gold,TextAnchor.MiddleCenter,true);Label(layer,q.name+(q.id==s.you?" (you)":""),.25f,y,.25f,.059f,32,ink,TextAnchor.MiddleLeft,true);Label(layer,q.secured.ToString(),.52f,y,.15f,.059f,34,ink);Label(layer,q.stolen.ToString(),.69f,y,.15f,.059f,34,ink);i++;}
            Label(layer,"+"+(own?.reward??0)+" cosmetic coins",.15f,.20f,.70f,.07f,37,mint);
            if(s.mode=="practice")Btn(layer,"PRACTICE AGAIN",.15f,.105f,.34f,.085f,()=>app.PracticeAgain(),true);
            else if(s.host==s.you)Btn(layer,"REMATCH LOBBY",.15f,.105f,.34f,.085f,()=>app.Queue("lobby"),true);
            else Label(layer,"Waiting for host",.15f,.105f,.34f,.085f,32,muted);
            Btn(layer,"Main Menu",.51f,.105f,.34f,.085f,()=>app.Leave());
        }
        public void Skins(){
            Reset("skins");Box(layer,"Overlay",0,0,1,1,new Color(.04f,.1f,.12f,.94f),false);Label(layer,"YOUR RAIDERS",.07f,.85f,.68f,.1f,73,gold,TextAnchor.MiddleLeft,true);Label(layer,app.Profile.coins+" COINS",.7f,.85f,.24f,.1f,42,mint);
            string[] n={"Mint Raider","Amber Scout","Violet Rogue","Solar Runner","Rose Trickster","Glacier Bot"};int[] prices={0,90,150,220,300,380};
            for(int i=0;i<6;i++){int index=i;float x=.07f+i%3*.29f,y=.51f-i/3*.33f;Box(layer,"Skin",x,y,.27f,.29f,panel);Box(layer,"Color",x+.09f,y+.16f,.09f,.095f,VaultRenderer.Palette[i]);Label(layer,n[i],x+.02f,y+.10f,.23f,.06f,35,ink,TextAnchor.MiddleCenter,true);
                bool unlocked=(app.Profile.unlocked&(1<<i))!=0;Btn(layer,app.Profile.skin==i?"Equipped":unlocked?"Equip":prices[i]+" coins",x+.02f,y+.025f,.23f,.065f,()=>app.Equip(index,prices[index]),unlocked&&app.Profile.skin!=i,app.Profile.skin!=i&&(unlocked||app.Profile.coins>=prices[i]));}
            Btn(layer,"Back",.07f,.06f,.87f,.08f,()=>app.Home());
        }
        public void Help(){Reset("help");Box(layer,"Overlay",0,0,1,1,new Color(.04f,.1f,.12f,.94f),false);Label(layer,"HOW TO HEIST",.13f,.77f,.74f,.13f,80,gold,TextAnchor.MiddleLeft,true);Label(layer,"Move with the left joystick. Collect treasure automatically. Heavier bags slow you down. Shove opponents to spill their loot. Use the ability button. Hold inside a green gate to extract. PC: WASD / arrows, Space, E, F. Connect both devices to one LAN server or a deployed HTTPS URL.",.13f,.32f,.74f,.42f,43,ink,TextAnchor.MiddleLeft);Btn(layer,app.Profile.sound?"Sound: ON":"Sound: OFF",.13f,.13f,.35f,.1f,()=>app.ToggleSound());Btn(layer,"Back",.52f,.13f,.35f,.1f,()=>app.Home());}
    }
}
