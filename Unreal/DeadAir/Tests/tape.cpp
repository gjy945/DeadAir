#include "../Source/DeadAir/TapeIndex.h"
#include <cassert>
#include <cstdio>
using namespace DATape;

int main() {
    static_assert(Count==30);
    Index Book;
    assert(!Book.Valid() && !Book.Known(-1) && !Book.Known(0));
    for(int I=0;I<Count;++I) {
        for (int B=0;B<256;++B) {
            bool Expected=B==0;
            if (I>0) {
                const int GearBits=B&7, Channel=B&~7;
                Expected=(GearBits==0 || (GearBits&Torch)) &&
                    (I==Count-1?(Channel==Left || Channel==Right):Channel==0);
            }
            assert(Index::Legal(I,B)==Expected);
        }
        assert(!Book.Reach(I+1,0));
        assert(Book.Reach(I,I==0?0:I==Count-1?Left|Torch|Lit|Stowed:Torch));
        assert(Book.Valid() && Book.Known(I));
        const auto Copy=Book.Entry;
        for(int Prev=0;Prev<=I;++Prev)assert(!Book.Reach(Prev,0));
        assert(Copy==Book.Entry && Book.Reached==I+1);
    }
    assert(!Book.Reach(Count,0) && !Book.Known(Count));
    Book.Entry[Count-1]=Right;assert(!Book.Valid());
    Book.Loadouts[Count-1]={};assert(Book.Valid());
    Book.Entry[Count-1]=Left|Right;assert(!Book.Valid());
    Book.Reached=0;assert(!Book.Valid());
    Book.Reached=20;assert(!Book.Valid());
    Book.Reached=100;assert(!Book.Valid());
    std::puts("Arrival: all 30 chapters, 7680 flag combinations and non-destructive replay passed.");
}
