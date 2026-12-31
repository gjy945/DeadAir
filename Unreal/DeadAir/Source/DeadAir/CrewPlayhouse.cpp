#include "DAStation.h"
#include "Components/AudioComponent.h"

namespace {
uint8 Fraction(double V){return FMath::Clamp(FMath::RoundToInt(V*255.),0,255);}
uint16 HeightFraction(double V){return FMath::Clamp(FMath::RoundToInt(V*65535.),0,65535);}
}

void ADADesk::SaveStage(FDAWatchFrame& Out)const {
    auto& F=Out.Stage;
    F.State=Stage.Mark | (Stage.Read<<2) | (Stage.Playing<<3) | (Stage.Held<<4) |
        (Stage.Released<<5) | (Stage.Open<<6) | (Stage.Finished<<7);
    F.Time=Stage.Time;F.Show=Stage.Show;F.Sweep=Stage.LightTime;
    F.Travel=HeightFraction(Stage.Travel);F.Hatch=HeightFraction(Stage.Hatch);
    F.Freeze=Fraction(Stage.Freeze/.86);F.Alarm=Fraction(Stage.Alert/6.);
    SaveDoors(Out.Convoy,0);
}

void ADADesk::ReceiveStage() {
    const auto& F=Shared.Stage;
    Stage.Mark=F.State&3;Stage.Read=F.State&4;Stage.Playing=F.State&8;
    Stage.Held=F.State&16;Stage.Released=F.State&32;Stage.Open=F.State&64;Stage.Finished=F.State&128;
    Stage.Time=F.Time;Stage.Show=F.Show;Stage.LightTime=F.Sweep;
    Stage.Hatch=F.Hatch/65535.;Stage.Travel=F.Travel/65535.;
    Stage.Freeze=F.Freeze*(.86/255.);Stage.Alert=F.Alarm*(6./255.);
    if(!HasFrame && Stage.Open && IsValid(MusicBox))MusicBox->Stop();
    ReceiveDoors(Shared.Convoy,0);
    PoseStage();
}

void ADADesk::SaveHotel(FDAWatchFrame& Out)const {
    auto& F=Out.Hotel;
    F.Clock=Hotel.Clock;F.Drive=Hotel.Drive;
    F.State=Hotel.Guest | (Hotel.Express<<2) | (Hotel.Signed<<3) | (Hotel.Delivered<<4) |
        (Hotel.Called<<5) | (Hotel.Overhead<<6) | (Hotel.Side<<7) | (Hotel.Key<<8) |
        (Hotel.Diverted<<9) | (Hotel.Fan<<10) | (Hotel.Finished<<11) | ((Hotel.Checked+1)<<12);
    // Bits 0-5 keep the car, occupied cabins and lift motion. The shared
    // reservoir uses the next byte in tenths of a second, including spent.
    F.Cabins=(Hotel.Car+1) | (Hotel.Cabins<<2) | (int(Hotel.Phase)<<4) | (Hotel.Tank()<<6);
    F.Depth=HeightFraction(Hotel.Depth);F.Doors=Fraction(Hotel.Sealed);
    F.Rear=Fraction(Hotel.Back);F.Signal=Fraction(Hotel.Signal/3.);
    F.Latch=Fraction(Hotel.Latch/.46);F.Slide=Fraction(Hotel.Slide);
    F.Pressure=Fraction(Hotel.Pressure);F.Shutter=Fraction(Hotel.Shutter);
    F.Lure=Fraction(Hotel.Lure/14.);F.Scare=Fraction(Hotel.Scare/4.);F.Alarm=Fraction(Hotel.Alarm/5.);
    F.Flight=uint8(Brood.Mode);
    Out.Threat=Matron.Feet;Out.Facing=FRotator::CompressAxisToByte(Matron.Angle);
    SaveDoors(Out.Convoy,0);
}

void ADADesk::ReceiveHotel(float Dt) {
    const auto Before=Hotel;
    const auto Prior=Brood.Mode;
    const auto& F=Shared.Hotel;
    Hotel.Clock=F.Clock;Hotel.Drive=F.Drive;
    Hotel.Guest=F.State&3;Hotel.Express=(F.State>>2)&1;
    Hotel.Signed=F.State&8;Hotel.Delivered=F.State&16;Hotel.Called=F.State&32;
    Hotel.Overhead=F.State&64;Hotel.Side=F.State&128;Hotel.Key=F.State&256;
    Hotel.Diverted=F.State&512;Hotel.Fan=F.State&1024;Hotel.Finished=F.State&2048;
    Hotel.Checked=((F.State>>12)&3)-1;
    Hotel.Car=(F.Cabins&3)-1;Hotel.Cabins=(F.Cabins>>2)&3;
    Hotel.Phase=DAHotel::Lift((F.Cabins>>4)&3);
    Hotel.ReadTank((F.Cabins>>6)&255);
    Hotel.Depth=F.Depth/65535.;Hotel.Sealed=F.Doors/255.;Hotel.Back=F.Rear/255.;
    Hotel.Signal=F.Signal*(3./255.);Hotel.Latch=F.Latch*(.46/255.);Hotel.Slide=F.Slide/255.;
    Hotel.Pressure=F.Pressure/255.;Hotel.Shutter=F.Shutter/255.;
    Hotel.Lure=F.Lure*(14./255.);Hotel.Scare=F.Scare*(4./255.);Hotel.Alarm=F.Alarm*(5./255.);
    Brood.Mode=DAHotel::Flight(F.Flight);
    const double Alpha=HasFrame?1.-FMath::Exp(-25.*Dt):1.;
    Matron.Feet=FMath::Lerp(Matron.Feet,FVector(Shared.Threat),Alpha);
    Matron.Angle+=Alpha*FMath::FindDeltaAngleDegrees(Matron.Angle,double(FRotator::DecompressAxisFromByte(Shared.Facing)));
    ReceiveDoors(Shared.Convoy,0);
    if(HasFrame)HotelAmbience(Before,Prior);
    PoseHotel();
}
