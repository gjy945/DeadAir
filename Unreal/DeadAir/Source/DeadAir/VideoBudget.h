#pragma once
#include <cstdint>

namespace DAMemory {
// Track the budget and usage from the same poll. A driver can change the
// process budget during a run, so min(budget)-max(usage) is not headroom.
struct FWindow {
    std::uint64_t Peak=0, MinimumBudget=0;
    std::int64_t LeastFree=0;
    unsigned Reads=0, Over=0;
    void Record(std::uint64_t Used,std::uint64_t Budget) {
        if (!Budget)return;
        const auto Free=static_cast<std::int64_t>(Budget)-static_cast<std::int64_t>(Used);
        if (Used>Peak)Peak=Used;
        if (!Reads || Budget<MinimumBudget)MinimumBudget=Budget;
        if (!Reads || Free<LeastFree)LeastFree=Free;
        if (Free<0)++Over;
        ++Reads;
    }
};
#if defined(PLATFORM_WINDOWS) && PLATFORM_WINDOWS
void Poll(FWindow& Window);
#endif
}
