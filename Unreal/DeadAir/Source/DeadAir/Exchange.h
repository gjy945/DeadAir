#pragma once
#include <cstdint>

// All transitions are independent of frame rate and UI. Pulses are clues,
// never a timer requiring players to wait before interacting.
namespace DAPatch {
enum class Device : uint8_t { None, Call, Breaker, Recorder, West, East, Seam, Gate };
enum class Event : uint8_t {
    None, PickUp, Busy, MainsOff, MainsOn, MotorMasked, PlayBack,
    OpenLine, WrongNumber, Connected, Reveal, Complete
};
struct State {
    bool Answered=false;
    bool Quiet=false;
    bool Heard=false;
    bool Patched=false;
    bool Open=false;
    bool Done=false;
    bool East=false;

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
