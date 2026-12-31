#include "DAStation.h"
#include "DAPursuer.h"

namespace {
// Only the last sample unlocks the physical crossing or phone.
uint16 Stroke(double Value) {
    return Value>=1.?65535:uint16(FMath::Clamp(FMath::RoundToInt(Value*65535.),0,65534));
}
uint8 ShortStroke(double Value) {
    return Value>=1.?255:uint8(FMath::Clamp(FMath::RoundToInt(Value*255.),0,254));
}
}

void ADADesk::SaveTide(FDAWatchFrame& Out)const {
    auto& F=Out.Tide;
    F.Clock=Tide.Time;
    F.CatchStart=Tide.CatchStart;
    const int Band=FMath::Clamp(FMath::RoundToInt((Tide.Mark-.26)/.165),0,2);
    F.State=Tide.Sea | (Band<<1) | (Tide.Vented<<3) | (Tide.Latched<<4) |
        (Tide.Released<<5) | (Tide.Bypassed<<6) | (Tide.Fill<<7) |
        (Tide.Dump<<8) | (Tide.Drained<<9) | (Tide.Finished<<10) | (Tide.Siphon<<11);
    F.Sash=ShortStroke(Tide.Sash);F.Chain=ShortStroke(Tide.Chain);
    F.Bridge=Stroke(Tide.Bridge);F.Water=Stroke(Tide.Water);F.Gate=Stroke(Tide.Door);
}

void ADADesk::ReceiveTide(float Dt) {
    const auto Before=Tide;
    const auto& F=Shared.Tide;
    Tide.Time=F.Clock;Tide.CatchStart=F.CatchStart;
    Tide.Sea=F.State&1;Tide.Mark=.26+.165*((F.State>>1)&3);
    Tide.Vented=F.State&8;Tide.Latched=F.State&16;Tide.Released=F.State&32;
    Tide.Bypassed=F.State&64;Tide.Fill=F.State&128;Tide.Dump=F.State&256;
    Tide.Drained=F.State&512;Tide.Finished=F.State&1024;Tide.Siphon=F.State&2048;
    Tide.Sash=F.Sash/255.;Tide.Chain=F.Chain/255.;
    Tide.Bridge=F.Bridge/65535.;Tide.Water=F.Water/65535.;Tide.Door=F.Gate/65535.;
    // Smooth the shoal between snapshots without predicting the latch,
    // the float, player movement or the authoritative rope interaction.
    if(!HasFrame || FMath::Abs(SwimClock-Tide.Time)>.24)SwimClock=Tide.Time;
    else {
        const double Drift=FMath::Clamp(Tide.Time-SwimClock,-.12,.12);
        SwimClock=FMath::Min(Tide.Time+.08,SwimClock+Dt*(1.+Drift*3.));
    }
    PoseTide(SwimClock);
    if(HasFrame)TideAmbience(Before);
}

void ADADesk::SaveWard(FDAWatchFrame& Out)const {
    auto& F=Out.Ward;
    F.Clock=Ward.Time;
    F.State=Ward.Bed | (Ward.Line<<2) | (Ward.Angle<<3) | ((Ward.Offset+1)<<5) |
        (Ward.Film<<7) | (Ward.Mounted<<8) | (Ward.Read<<9) | (Ward.Called<<10) |
        (Ward.Across<<11) | (Ward.Beacon<<12) | (Ward.Finished<<13) | (Ward.Page<<14);
    F.Cart=Stroke(Ward.Cart);F.Gate=Stroke(Ward.Gate);F.Shutter=Stroke(Ward.Shutter);
    F.Arm=Hunter?Hunter->ArmFrame():0;
    Out.Convoy.SetNum(Ward.Doors);
    for(int I=0;I<Ward.Doors;++I) {
        const auto& Leaf=Ward.Door[I];
        const int Travel=Leaf.Travel>=1.?32767:FMath::Clamp(FMath::RoundToInt(Leaf.Travel*32767.),0,32766);
        Out.Convoy[I]=Travel | (Leaf.Open?0x8000:0);
    }
}

void ADADesk::ReceiveWard() {
    const auto& F=Shared.Ward;
    const int S=F.State;
    bool Moving=!HasFrame || Ward.Cart!=F.Cart/65535. || Ward.Gate!=F.Gate/65535. ||
        Ward.Shutter!=F.Shutter/65535. || Ward.Angle!=((S>>3)&3) || Ward.Offset!=((S>>5)&3)-1 ||
        Ward.Film!=bool(S&128) || Ward.Mounted!=bool(S&256) || Ward.Read!=bool(S&512);
    if(HasFrame && !Ward.Read && (S&512))NextTone=F.Clock+.31;
    Ward.Time=F.Clock;
    Ward.Bed=S&3;Ward.Line=(S>>2)&1;Ward.Angle=(S>>3)&3;Ward.Offset=((S>>5)&3)-1;
    Ward.Film=S&128;Ward.Mounted=S&256;Ward.Read=S&512;Ward.Called=S&1024;
    Ward.Across=S&2048;Ward.Beacon=S&4096;Ward.Finished=S&8192;Ward.Page=(S>>14)&3;
    Ward.Cart=F.Cart/65535.;Ward.Gate=F.Gate/65535.;Ward.Shutter=F.Shutter/65535.;
    if(Shared.Convoy.Num()==Ward.Doors)for(int I=0;I<Ward.Doors;++I) {
        auto& Leaf=Ward.Door[I];
        const uint16 Packed=Shared.Convoy[I];
        const double Travel=(Packed&0x7fff)/32767.;
        Moving|=Leaf.Travel!=Travel;
        Leaf.Travel=Travel;Leaf.Open=(Packed&0x8000)!=0;
    }
    PoseWard(Moving);
    WardAmbience();
}
