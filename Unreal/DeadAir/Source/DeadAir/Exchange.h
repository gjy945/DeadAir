#pragma once
#include <cstdint>

// All transitions are independent of frame rate and UI. Pulses are clues,
// never a timer requiring players to wait before interacting.
namespace DAPatch {
enum class Device : uint8_t { None, Call, Breaker, Recorder, West, East, Seam, Gate };
enum class Event : uint8_t {
    None, PickUp, Busy, MainsOff, MainsOn, MotorMasked, PlayBack,
    OpenLine, WrongNumber, Connected, Reveal, Complete, CallBack, Spent
};
// One reliable message starts the complete pattern on each machine. A
// delayed frame must never play two strokes on top of one another.
enum class RingCode : uint8_t { Silent=0, Single=2, Pair=3, ReturnCall=4 };
struct Cadence {
    RingCode Code=RingCode::Silent;
    double StrokeAt=0;
    unsigned Count=0;
    static constexpr double Gap=1.04, Fade=.46;
    unsigned Length()const {
        return Code==RingCode::Pair?2:Code==RingCode::ReturnCall?3:Code==RingCode::Single?1:0;
    }
    bool Start(RingCode Next,double Now) {
        if(Next==RingCode::Silent || (Code==Next && Count<Length()))return false;
        if(Code==Next && Now-StrokeAt<Gap)return false;
        Code=Next;StrokeAt=Now;Count=1;
        return true;
    }
    bool Advance(double Now) {
        if(Count>=Length() || Now-StrokeAt<Gap)return false;
        StrokeAt=Now;
        ++Count;
        return true;
    }
    double Glow(double Now)const {
        const double Age=Now-StrokeAt;
        if(!Count || Age<0. || Age>=Fade)return 0.;
        const double Remaining=1.-Age/Fade;
        return Remaining*Remaining;
    }
};
struct State {
    bool Answered=false;
    bool Quiet=false;
    bool Heard=false;
    bool Patched=false;
    bool Open=false;
    bool Done=false;
    bool East=false;
    bool CalledBack=false;

    bool CanCallBack()const {return Heard && !Quiet && !CalledBack && !Patched && !Done;}
    RingCode Sound(Event Result)const {
        if(Result==Event::CallBack)return RingCode::ReturnCall;
        if(Result!=Event::PlayBack)return RingCode::Silent;
        return East?RingCode::Pair:RingCode::Single;
    }

    Event Use(Device Target) {
        if (Done) return Event::None;
        switch(Target) {
        case Device::Call:
            if (Answered) return Patched ? Event::Connected : Event::Busy;
            Answered=true;
            return Event::PickUp;
        case Device::Breaker:
            Quiet=!Quiet;
            return Quiet ? Event::MainsOff : Event::MainsOn;
        case Device::Recorder:
            if (!Answered) return Event::OpenLine;
            if (Patched) return Event::Busy;
            // With mains restored, the tape deck can ring the entry phone
            // once. It never changes the target or gates the normal route.
            if (CanCallBack()) {CalledBack=true;return Event::CallBack;}
            if (!Quiet && CalledBack) return Event::Spent;
            if (!Quiet) return Event::MotorMasked;
            Heard=true;
            return Event::PlayBack;
        case Device::West:
        case Device::East:
            if (!Heard || Quiet) return Event::OpenLine;
            if (Patched) return Event::Connected;
            if ((Target==Device::East)!=East) return Event::WrongNumber;
            Patched=true;
            return Event::Connected;
        case Device::Seam:
            if (!Patched) return Event::OpenLine;
            if (Open) return Event::None;
            Open=true;
            return Event::Reveal;
        case Device::Gate:
            if (!Open) return Event::None;
            Done=true;
            return Event::Complete;
        default:
            return Event::None;
        }
    }
};
}
