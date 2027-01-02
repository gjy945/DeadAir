#pragma once

class UWorld;

namespace DAExchange {
// Cut back the inner corners along the phone, recorder and both return routes.
// Coordinates are hall.py bays. Keep the walls with phones, ducts, fuse box
// and the lift pocket intact. No evidence or interaction changes position.
struct Bay {int X,Y;};
inline constexpr Bay Recesses[]={
    {1,12},{3,10},{5,10},{6,12},                // entry bend and night desk
    {2,8},{4,6},{5,7},{3,4},{4,4},{3,2},{6,2}, // west handset
    {8,6},{8,7},{9,8},{10,10},{11,6},{12,6},{10,4},{12,2},
    {14,4},{16,6},{14,8},{14,10},{16,11},{14,12},
    {18,9},{20,7},{20,11},{19,12},             // east handset and return
    {8,10},{11,10},{19,4}                      // cross-aisle, tape desk and east escape
};
void OpenBays(UWorld* World);
}
