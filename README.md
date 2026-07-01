# The Forbidden Colour

A dependency-free static website about the rumoured eighth colour, withdrawn from
public charts in the early 1900s.

Open `index.html` in a browser to view it.

## Notes

- The aperture reveals the colour for 5 seconds, then locks for the remainder of
  the minute.
- The lockout timestamp is stored in `localStorage`, so refreshing the page does
  not immediately reset the viewing window.
- The colour uses an embedded 5-second HEVC `hvc1` MP4 data URL tagged as
  BT.2020/PQ HDR. Display-P3 CSS and a `dynamic-range: high` media query sit
  underneath it as the fallback layer.
- Browsers without HEVC/HDR support receive the CSS approximation.
- No external assets, build tools, or package installs are required.
