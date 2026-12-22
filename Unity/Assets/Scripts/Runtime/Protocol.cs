using System;
namespace LootLockdown {
    [Serializable] public class Request {
        public string token="",name="",code="",command="",arena="vault";
        public int skin,seq,shoveSeq,abilitySeq,interactSeq;
        public float dx,dy;
        public bool practice;
    }
    [Serializable] public class Response {public string token,error;public Snapshot snapshot;public bool ok;}
    [Serializable] public class RectData {public float x,y,w,h;public bool active;public string state;}
    [Serializable] public class GateData {public string id;public float x,y,r,closes;public bool open,warning;}
    [Serializable] public class SwitchData {public string id;public float x,y;}
    [Serializable] public class LootData {public int id,value,weight;public string kind;public float x,y,available;}
    [Serializable] public class PowerData {public int id;public string kind;public float x,y;}
    [Serializable] public class PlayerData {
        public string id,name,ability;public int skin,value,weight,secured,stolen;
        public float x,y,dir,gateProgress,shove;
        public bool bot,ready,connected,extracted,shield,dash,magnet,stunned;
    }
    [Serializable] public class ResultData {
        public string id,name;public int skin,secured,stolen,reward,rank;public bool bot,extracted,won;public float extractAt;
    }
    [Serializable] public class EventData {public int id;public string kind,actor,text;public float x,y,at;}
    [Serializable] public class RushData {public string state,holder,name;public float x,y,seconds;public int value;}
    [Serializable] public class Snapshot {
        public string code,you,host,state,mode,map,mapId,reason;public RushData rush;public int matchId,seed;public float remaining,countdown,clock,width,height;
        public RectData[] walls,lasers;public RectData barrier;public GateData[] gates;public SwitchData[] switches;
        public LootData[] loot;public PowerData[] powers;public PlayerData[] players;public EventData[] events;public ResultData[] results;
    }
    [Serializable] public class LocalProfile {
        public string name="Raider",server="http://localhost:8080",arena="vault";public int coins,skin,unlocked=1,matches,wins,best;public bool sound=true;
    }
}
