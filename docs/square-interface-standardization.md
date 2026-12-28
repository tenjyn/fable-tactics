# Square interface standardization

New combat simulator, quick-start, ruleset and martial playtest battles use square grids. Board Builder exports square row/column maps; existing hex map payloads can be imported as rectangular tile arrays (not a geometry-preserving conversion). Existing explicit hex shapes and saved battles remain supported. Quick-start radius presets translated to rectangular dimensions; ring preset becomes a 10×10 rectangle. Legacy custom layouts remain hex-based. Browser verification pending. No changes to class stats or progression.
