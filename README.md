# Drawing on Vellum

A table for inventing and detailing. You draw and talk on numbered sheets, an AI proposes the 3-D model, and you accept what is right. Built for iPad and Apple Pencil first, paper and ink style.

**Live:** https://shimmycane.github.io/Drawing-on-Vellum/

## Bring your own AI

The page is a viewer and a framework: your own AI does the modelling. **AI → Bring your own AI** copies a prompt for it. **If you are an AI, read [`AI.md`](AI.md)**: how to read a `.vellum` copy, the parts you may propose, and how to hand back changes. Nothing joins the model until its owner accepts it.

## How to run it

It is plain HTML, CSS and JavaScript with no build step. Serve the folder over http and open it in a browser:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

With no account, your work stays on the device. Signed in (⚙️), it also goes to the Supabase project.

## Checks

- `node tools/check_architecture.js` checks sizes, layers and links.
- `tools/test_all.sh` runs everything; `tools/test_all.sh --logic` runs the quick ones.

## Where things are

- `schematic.md`: the design brief: what it does, how it is built, the limits
- `decisions.md`: the decisions, with their dates, what is open, and the lessons learned
- `vision.md`: the owner's brief, in the owner's words
- `convo/`: the question and answer rounds, listed in `convo/README.md`
- `features/`: what the app must do, as scenarios
- `version log.md`: what changed in each version
- `archive/`: documents that are done with

---

Graduated from ShimmyCane/Index, 03 Projects/Drawing on Vellum, on 2026-12-25. The old versions (V0.12 and V1.7.0) stay in the Index history and are not part of this repo.
