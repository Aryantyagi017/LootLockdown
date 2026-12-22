using UnityEngine;
using System.Collections.Generic;
namespace LootLockdown {
    public sealed class HeistAudio : MonoBehaviour {
        AudioSource source;readonly Dictionary<string,AudioClip> tones=new();public bool Enabled=true;
        void Awake(){source=gameObject.AddComponent<AudioSource>();source.playOnAwake=false;source.volume=.23f;tones["pickup"]=Tone("pickup",600,830,.12f);tones["extract"]=Tone("extract",440,880,.4f);tones["spill"]=Tone("spill",260,140,.19f);tones["shove"]=Tone("shove",180,100,.1f);tones["zap"]=Tone("zap",230,80,.16f);tones["ability"]=Tone("ability",300,620,.19f);}
        AudioClip Tone(string n,float a,float b,float seconds){const int rate=22050;int len=(int)(rate*seconds);var samples=new float[len];float phase=0;
            for(int i=0;i<len;i++){float t=(float)i/len;phase+=2*Mathf.PI*Mathf.Lerp(a,b,t)/rate;samples[i]=Mathf.Sin(phase)*Mathf.Min(1,t*20)*Mathf.Pow(1-t,1.8f)*.35f;}
            var clip=AudioClip.Create(n,len,1,rate,false);clip.SetData(samples,0);return clip;}
        public void Play(string kind){if(Enabled&&source!=null&&tones.TryGetValue(kind,out var clip))source.PlayOneShot(clip);}
    }
}
