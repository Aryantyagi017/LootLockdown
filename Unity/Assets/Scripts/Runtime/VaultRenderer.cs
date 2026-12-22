using UnityEngine;
using System.Collections.Generic;
using System.Linq;
namespace LootLockdown {
    public sealed class VaultRenderer {
        public static readonly Color[] Palette={C("60EAB1"),C("FF9D65"),C("9892FA"),C("EFCA60"),C("F18AC4"),C("75CFF4")};
        static readonly Dictionary<Color,Material> materials=new();
        readonly Transform parent;Transform world,actors,objects;Camera cam;
        readonly Dictionary<string,RaiderView> raiders=new();
        readonly Dictionary<int,GameObject> treasure=new(),powers=new();
        readonly Dictionary<string,GameObject> gates=new();
        readonly List<GameObject> lasers=new();
        GameObject barrier;bool temple;Snapshot model;int lastMatch=-1;string lastCode="";
        Vector3 focus=new(14,0,-9);
        sealed class RaiderView {public GameObject root,bag,shield;public Vector3 target;public float dir;public bool controlled;public PlayerData data;}
        public VaultRenderer(Transform p,Camera cam){parent=p;this.cam=cam;}
        public static Color C(string hex){ColorUtility.TryParseHtmlString("#"+hex,out var c);return c;}
        static Material Mat(Color c){
            if(materials.TryGetValue(c,out var m)&&m!=null)return m;
            var src=Resources.Load<Material>("LootLockdownBase");m=src!=null?new Material(src):new Material(Shader.Find("Standard"));m.color=c;
            if(m.HasProperty("_Glossiness"))m.SetFloat("_Glossiness",.13f);materials[c]=m;return m;
        }
        static GameObject Shape(PrimitiveType type,Transform root,Vector3 position,Vector3 scale,Color color){
            var g=GameObject.CreatePrimitive(type);g.transform.SetParent(root,false);g.transform.localPosition=position;g.transform.localScale=scale;
            var col=g.GetComponent<Collider>();if(col!=null)Object.Destroy(col);g.GetComponent<Renderer>().sharedMaterial=Mat(color);return g;
        }
        static Vector3 Pos(float x,float y,float lift=0)=>new(x,lift,-y);
        GameObject CubeRect(RectData r,float h,Color color){return Shape(PrimitiveType.Cube,world,Pos(r.x+r.w/2,r.y+r.h/2,h*.5f),new(r.w,h,r.h),color);}
        void Clear(){
            if(world!=null){world.gameObject.SetActive(false);Object.Destroy(world.gameObject);}
            world=new GameObject(temple?"Sunstone Temple":"Golden Vault").transform;world.SetParent(parent,false);actors=new GameObject("Raiders").transform;actors.SetParent(world,false);objects=new GameObject("Treasure").transform;objects.SetParent(world,false);
            raiders.Clear();treasure.Clear();powers.Clear();gates.Clear();lasers.Clear();barrier=null;
        }
        void Floor(){
            Shape(PrimitiveType.Cube,world,new(14,-.18f,-9),new(28,.35f,18),C(temple?"806B45":"3D605C"));
            // Broad inset floor stripes keep the vault readable without hundreds of tile draw calls.
            for(int i=0;i<=28;i++)Shape(PrimitiveType.Cube,world,new(i,.003f,-9),new(.018f,.012f,18),C(temple?"6B5738":"304B4B"));
            for(int i=0;i<=18;i++)Shape(PrimitiveType.Cube,world,new(14,.003f,-i),new(28,.012f,.018f),C(temple?"6B5738":"304B4B"));
            for(int i=0;i<9;i++){Shape(PrimitiveType.Cube,world,new(.9f+i*3.1f,.018f,-.25f),new(1.4f,.03f,.1f),C("A99963"));Shape(PrimitiveType.Cube,world,new(.9f+i*3.1f,.018f,-17.75f),new(1.4f,.03f,.1f),C("A99963"));}
            Shape(PrimitiveType.Cube,world,new(14,-.60f,-9),new(29,.5f,19),C("203940"));
        }
        void Build(Snapshot s){
            temple=s.mapId=="temple";Clear();Floor();
            foreach(var w in s.walls??new RectData[0]){
                CubeRect(w,.85f,C(temple?"99794C":"496966"));Shape(PrimitiveType.Cube,world,Pos(w.x+w.w/2,w.y+w.h/2,.88f),new(w.w,.10f,w.h),C(temple?"C8AB74":"769288"));
            }
            if(s.barrier!=null){barrier=CubeRect(s.barrier,.8f,C("E2AC58"));barrier.SetActive(s.barrier.active);}
            foreach(var g in s.gates??new GateData[0]){
                var gate=Shape(PrimitiveType.Cylinder,world,Pos(g.x,g.y,.025f),new(g.r*2,.025f,g.r*2),C("77DCA4"));gates[g.id]=gate;
                Shape(PrimitiveType.Cube,world,Pos(g.x,g.y-1.34f,.85f),new(2.1f,1.6f,.25f),C("456C65"));
            }
            foreach(var l in s.lasers??new RectData[0])lasers.Add(CubeRect(l,.08f,C("E9866B")));
            foreach(var sw in s.switches??new SwitchData[0]){Shape(PrimitiveType.Cube,world,Pos(sw.x,sw.y,.11f),new(.6f,.2f,.6f),C("1D383E"));Shape(PrimitiveType.Cube,world,Pos(sw.x,sw.y,.24f),new(.35f,.1f,.35f),C("72DFB5"));}
            lastMatch=s.matchId;lastCode=s.code;focus=new(14,0,-9);
        }
        GameObject Loot(LootData t){
            Color c=t.kind=="coin"?C("FFD16C"):t.kind=="gold"?C("F6AC4C"):t.kind=="gem"?C("62E5DF"):t.kind=="sunstone"?C("FFF18D"):C("E8ACF3");
            var o=new GameObject("Loot "+t.kind);o.transform.SetParent(objects,false);o.transform.position=Pos(t.x,t.y,.08f);
            var m=Shape(t.kind=="coin"?PrimitiveType.Cylinder:PrimitiveType.Cube,o.transform,new(0,.16f,0),t.kind=="coin"?new(.47f,.095f,.47f):t.kind=="sunstone"?new(.65f,.65f,.65f):new(.36f,.29f,.36f),c);
            if(t.kind=="gem"||t.kind=="relic"||t.kind=="sunstone")m.transform.rotation=Quaternion.Euler(25,45,25);return o;
        }
        RaiderView CreateRaider(PlayerData p,bool local){
            var root=new GameObject("Raider "+p.id);root.transform.SetParent(actors,false);
            Color c=Palette[Mathf.Clamp(p.skin,0,5)];root.transform.position=Pos(p.x,p.y);
            Shape(PrimitiveType.Sphere,root.transform,new(0,.32f,0),new(.62f,.65f,.58f),c);
            Shape(PrimitiveType.Sphere,root.transform,new(0,.64f,.045f),new(.51f,.43f,.49f),c);
            Shape(PrimitiveType.Cube,root.transform,new(0,.65f,.245f),new(.42f,.16f,.08f),C("1D383E"));
            Shape(PrimitiveType.Sphere,root.transform,new(-.095f,.65f,.295f),new(.085f,.085f,.065f),C("DEF9E4"));
            Shape(PrimitiveType.Sphere,root.transform,new(.095f,.65f,.295f),new(.085f,.085f,.065f),C("DEF9E4"));
            Shape(PrimitiveType.Sphere,root.transform,new(-.18f,.105f,.075f),new(.23f,.16f,.28f),C("22404B"));
            Shape(PrimitiveType.Sphere,root.transform,new(.18f,.105f,.075f),new(.23f,.16f,.28f),C("22404B"));
            Shape(PrimitiveType.Sphere,root.transform,new(-.31f,.33f,0),new(.13f,.24f,.16f),c);
            Shape(PrimitiveType.Sphere,root.transform,new(.31f,.33f,0),new(.13f,.24f,.16f),c);
            var bag=Shape(PrimitiveType.Sphere,root.transform,new(0,.40f,-.29f),new(.34f,.42f,.34f),C("C3975D"));
            var shield=Shape(PrimitiveType.Cylinder,root.transform,new(0,.035f,0),new(1.1f,.025f,1.1f),C("78E4D9"));shield.SetActive(false);
            if(local)Shape(PrimitiveType.Cylinder,root.transform,new(0,.015f,0),new(.94f,.014f,.94f),C("B9F7D5"));
            return new RaiderView{root=root,bag=bag,shield=shield,target=root.transform.position,controlled=local,data=p};
        }
        public void Apply(Snapshot s){
            model=s;
            if(world==null||lastMatch!=s.matchId||lastCode!=s.code)Build(s);
            if(barrier!=null&&s.barrier!=null)barrier.SetActive(s.barrier.active);
            foreach(var g in s.gates??new GateData[0])if(gates.TryGetValue(g.id,out var o))o.GetComponent<Renderer>().sharedMaterial=Mat(g.open?C("78DDA8"):C("E48269"));
            for(int i=0;i<lasers.Count&&i<s.lasers.Length;i++)lasers[i].GetComponent<Renderer>().sharedMaterial=Mat(s.lasers[i].state=="on"?C("F36962"):s.lasers[i].state=="warn"?C("DDBD59"):C("29494A"));
            var wanted=new HashSet<string>();
            foreach(var p in s.players??new PlayerData[0]){
                wanted.Add(p.id);
                if(!raiders.TryGetValue(p.id,out var v)){v=CreateRaider(p,p.id==s.you);raiders.Add(p.id,v);}
                v.root.SetActive(p.connected&&!p.extracted);v.target=Pos(p.x,p.y);v.dir=p.dir;v.data=p;v.bag.SetActive(p.weight>0);
                float w=.27f+.45f*Mathf.Clamp01(p.weight/32f);v.bag.transform.localScale=new(w,w*1.25f,w);
                v.shield.SetActive(p.shield);
            }
            foreach(var id in raiders.Keys.Where(x=>!wanted.Contains(x)).ToArray()){Object.Destroy(raiders[id].root);raiders.Remove(id);}
            var lootIds=new HashSet<int>();foreach(var t in s.loot??new LootData[0]){lootIds.Add(t.id);if(!treasure.ContainsKey(t.id))treasure[t.id]=Loot(t);}
            foreach(var id in treasure.Keys.Where(x=>!lootIds.Contains(x)).ToArray()){Object.Destroy(treasure[id]);treasure.Remove(id);}
            var powerIds=new HashSet<int>();foreach(var t in s.powers??new PowerData[0]){powerIds.Add(t.id);if(!powers.ContainsKey(t.id))powers[t.id]=Shape(PrimitiveType.Sphere,objects,Pos(t.x,t.y,.32f),new(.42f,.42f,.42f),t.kind=="shield"?C("60E4E0"):t.kind=="dash"?C("B1F09D"):C("E5A9EB"));}
            foreach(var id in powers.Keys.Where(x=>!powerIds.Contains(x)).ToArray()){Object.Destroy(powers[id]);powers.Remove(id);}
        }
        public void Preview(int skin){
            model=null;temple=false;Clear();Floor();lastMatch=-1;lastCode="";
            for(int i=0;i<4;i++){var w=new RectData{x=8+i*4,y=5,w=.55f,h=3};CubeRect(w,1f,C("607F76"));}
            var p=new PlayerData{id="preview",skin=skin,x=15,y=9,weight=23,connected=true};var r=CreateRaider(p,false);r.root.transform.localScale=Vector3.one*2.2f;r.bag.transform.localScale=new(.6f,.8f,.6f);r.root.transform.rotation=Quaternion.Euler(0,180,0);
            for(int i=0;i<12;i++)Loot(new LootData{id=i,kind=i%3==0?"gem":"gold",x=10+i%6*1.35f,y=10+Mathf.Floor(i/6)*1.5f});
            focus=new(14,0,-9);Frame();
        }
        public void Frame(){
            float aspect=Mathf.Max(.7f,(float)Screen.width/Mathf.Max(1,Screen.height));cam.orthographicSize=Mathf.Max(7.2f,12.2f/aspect);
        }
        public void Update(float dt){
            if(model!=null){
                foreach(var v in raiders.Values){if(v.root==null||!v.root.activeSelf)continue;v.root.transform.position=Vector3.Lerp(v.root.transform.position,v.target,Mathf.Clamp01(dt*18));Vector3 facing=new(Mathf.Cos(v.dir),0,-Mathf.Sin(v.dir));if(facing.sqrMagnitude>.1f)v.root.transform.rotation=Quaternion.Slerp(v.root.transform.rotation,Quaternion.LookRotation(facing),dt*12);}
                var p=model.players.FirstOrDefault(q=>q.id==model.you&&!q.extracted)??model.players.FirstOrDefault(q=>q.connected&&!q.extracted);
                if(p!=null){float tx=Mathf.Clamp(p.x,10,18),ty=Mathf.Clamp(p.y,6,12);focus=Vector3.Lerp(focus,Pos(tx,ty),Mathf.Min(1,dt*5));}
            }
            foreach(var o in powers.Values)if(o!=null)o.transform.Rotate(0,dt*75,0,Space.World);
            cam.transform.position=focus+new Vector3(0,18,-12);cam.transform.LookAt(focus);
        }
    }
}
