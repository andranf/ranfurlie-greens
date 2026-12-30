# BF1 log

Page: andranf.github.io/ranfurlie-greens/bf1/ . Logs BF1 (fairway patch) checks with a photo, a note and a location, and lines them up with the weather that came before. Made 30 Dec 2026.

## Where things are
| What | Where |
|---|---|
| Record | Google Sheet "BF1 Log" (private, Andy's Gmail account). Log tab is ADD ONLY: a change is a new row, the latest "Changed at" for an ID counts, "Removed" = Yes means gone |
| Photos | Drive folder "BF1 photos" (private). The Photos tab ties each photo ID to its Drive file |
| Saving | BF1.gs in the "Ranfurlie Safety" Apps Script project, last in the file list, on its OWN deployment "BF1 log v1". To change it: edit, run bfSelfTest, then Deploy > Manage deployments > that one > Edit > New version |
| Passcode | Field book staff passcode works, and phones already signed in to the field book go straight in. People outside the crew use the one in the BF1 sheet's Settings tab. Never write either in a file, a post or a chat |
| Weather | wx/ranfurlie.json, daily since 1994 (ERA5 / ERA5-Land through Open-Meteo). The page adds newer days and the forecast itself. `python3 history.py ranfurlie -38.1203 145.2440` brings it up to date; once or twice a year is plenty |

## Build
`python3 bf1/_build/test_photos.py && node bf1/_build/test.js moisture/geo2.json && python3 bf1/_build/build.py .` then push. After changing leaflet or an icon, raise `C` in sw.js.

## Rules
- No location, no save. The page blocks it and so does BF1.gs.
- Location comes from the phone's GPS, the photo's own GPS, or a pin placed by hand, and the log says which. Never guess one.
- A check with nothing showing ("Not active") matters as much as an active one. Without those there is nothing to compare with.
- Nothing from John Kaminski's unpublished trials goes on the page or in this repo unless he says so.

## How the patterns work (core.js)
Every spot checked at a place on one day counts as one day, because they shared the same weather. Active days are compared with days nothing showed ("fading" sits out). 60 lead-ups are tried: rain, ET minus rain, day and night temperature, humidity and soil temperature over 3 to 60 days, a few singles, and pairs that run one after the other (8 to 30 days before, then the last 7).
The test for luck and season: put the same dates into every other year on record and see how often that year's weather lines up just as well. "Worth watching" beats 95% of years. "Strong lead" needs 10 active and 10 clean days and beats the best result out of all 60 in 95% of years. On made-up data (test.js) pure luck gave a strong lead in 3 of 60 runs and BF1 that only followed the calendar gave none in 12.
Leads are links, not causes. A lead is only worth acting on once it holds on checks made after it was first spotted.
