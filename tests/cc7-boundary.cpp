// Run with node tests/check-cc7-boundary.cjs, which supplies the Uno firmware helper.
#include <stdint.h>

static bool refresh_midi_loop_cc;
#include "cc7-under-test.h"

volatile uint16_t checks;
volatile uint16_t failureLine;

#define CHECK(condition) do { \
  ++checks; \
  if (!(condition) && !failureLine) failureLine = __LINE__; \
} while (0)

static void resetCase(uint8_t sent, int8_t direction = 0)
{
  sent_volume_cc = sent;
  pending_volume_cc = 0;
  pending_volume_visits = 0;
  refresh_midi_loop_cc = false;
#if OT_ADAPTIVE_CC7
  volumeRun = direction * (OT_ADAPTIVE_CC7 == 1 ? 2 : 3);
  volumeRunAge = OT_ADAPTIVE_CC7 == 1 ? 6 : 3;
#endif
}

static uint8_t request(int16_t level, bool note = false)
{
  return volumeControllerValue(level >> 5, level, note);
}

int main()
{
  // Keep both adjacent bins away from the endpoint bypasses.
  for (uint8_t sent = 2; sent <= 125; ++sent)
  for (int8_t sign = -1; sign <= 1; sign += 2)
  for (int16_t depth = 1; depth <= 16; ++depth)
  for (uint8_t moving = 0; moving <= 1; ++moving)
  {
    resetCase(sent, moving ? sign : 0);
    const int16_t level = sent * 32 + (sign > 0 ? 31 + depth : -depth);
    const uint8_t threshold = moving && OT_ADAPTIVE_CC7 ? 3 : 14;
    const uint8_t visits = depth > threshold ? 1 : (OT_ADAPTIVE_CC7 == 1 && depth <= 3 ? 4 : 3);
    for (uint8_t i = 1; i <= visits; ++i)
      CHECK(request(level) == (i == visits ? sent + sign : sent));

    // No send committed. A confirmed marginal move must survive a full UART window.
    if (visits > 1) CHECK(request(level) == sent + sign);
  }

  // CC7 40 spans 1280..1311. Returning inside cancels a pending crossing.
  resetCase(40);
  CHECK(request(1279) == 40);
  CHECK(request(1279) == 40);
#if OT_ADAPTIVE_CC7 == 1
  CHECK(request(1279) == 40);
#endif
  CHECK(request(1280) == 40);
  CHECK(pending_volume_visits == 0);
  CHECK(request(1279) == 40);
  CHECK(request(1312) == 40); // Changing direction restarts confirmation.
  CHECK(pending_volume_visits == 1);
  CHECK(request(1312) == 40);
  CHECK(request(1315) == 41); // A deeper third reading need not wait.

  resetCase(40);
  CHECK(request(1279, true) == 39);
  CHECK(pending_volume_visits == 0);
  refresh_midi_loop_cc = true;
  CHECK(request(1312) == 41);
  resetCase(40);
  CHECK(request(1260) == 39);
  CHECK(request(1400) == 43);
  resetCase(1);
  CHECK(request(31) == 0);
  resetCase(126);
  CHECK(request(4064) == 127);
  resetCase(0);
  CHECK(request(32) == 1);
#if OT_ADAPTIVE_CC7
  resetCase(40, 1);
  volumeRunAge = 0;
  CHECK(request(1316) == 40);
  resetCase(40, -1);
  CHECK(request(1316) == 40);
#endif

  asm volatile("break");
  for (;;) {}
}
