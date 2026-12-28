# One More Test 13

Two cars show 12.05 V at the battery. Should you buy a new alternator?

One More Test chooses the next measurement that can tell a wiring fault from low voltage at the source. It shows where the probes go, explains why the result matters and flags a parts decision that the evidence cannot support.

[Watch the live case](https://one-more-test-camx3.sprites.app/?demo=1)  ·  [Try the starter](https://one-more-test-camx3.sprites.app/?demo=starter)  ·  [Download the offline simulation](https://github.com/georgivasilevvv/one-more-test/raw/refs/heads/main/demo.html)

## Watch a case

Open **Watch the case** in the English interface or visit the running server at **/?demo=1**. The meter plays out a simulated fault. Watch the voltage return to 14.05 V after the virtual wiring repair, then choose **Compare another fault**. The second car starts with the same number. Its output is low at the source, so repairing the same wire would miss the problem. No tools, login, vehicles or model downloads are needed to follow the example.

**Where the agent makes a decision.** The simulator knows the hidden fault. The decision function sees only observations and a fieldbook. After each reading it eliminates incompatible possibilities and scores each useful next test by its time plus the expected time of the remaining tests. The search looks ahead to the end of the case. The simulated meter returns a signed voltage for any two points on a six-node circuit. The demo assumes a single fault among six possible states including a healthy reference. Real cars can have several faults at once.

## What runs where

From a source checkout, use `python3 preview.py --offline` to explore the app. The ZIP commands below describe the separate desktop edition.

- **Sprite server.** Run `python3 server.py` from the extracted source tree. It listens on 127.0.0.1 and port 8080 by default. A Sprite service can set `HOST=0.0.0.0` and `PORT=8080`. The interactive demo calls the planning endpoint `POST /api/trace`. The hosted guide works without a language model. The personal chat, PDF import and language model server are never exposed as remote inference endpoints by server.py.
- **Connector.** With `OMT_BOOK_REPO=owner/repository` and `OMT_CONNECTOR=omt-fieldbook`, the server reads the file `fieldbook/repairs.json` through a Sprites custom API connector configured for the GitHub API. The gateway supplies the credential. Counts of previous jobs weight the hypotheses and duration estimates shape the test order. The bundled 30 jobs are synthetic. The app validates both tables and caches the result. Inspect `/api/status` for the data source and revision. A fresh read shows `live`. A connector failure uses the most recent valid copy or a labeled sample. The demo does not send chat or car details to GitHub.
- **Standalone HTML.** A self-contained copy of the demo uses the sample fieldbook and local circuit planner. It never uses the Sprite or Ollama. Run `python3 portable.py` from the source directory to build another copy.
- **Local ZIP.** The desktop chat uses a local model for every submitted utterance while Ollama is enabled. It starts in English. Bulgarian remains available. The local launcher uses the sample fieldbook. Local preview does not publish or edit accounts.

## The silent starter

Choose **Compare 3 cars** above the probe map or use **/?demo=starter**. Both demos are available on the home screen and during an ordinary chat. Closing a demo returns you to the current case. All three cars have the same rested voltage. Car A loses the start request at the relay. Car B receives a command but stays silent. Car C has an open control fuse. Select **50 · Signal** and compare A with C. Switch to **Fuse out** and compare the same pair. Try **Fuse in** to check the supply in the simulation. The separate heavy feed can be explored at **30 · Supply**. The black probe stays on N. The switch symbol represents the request path, including any relay or interlock. Example voltages have no effect on a personal case.

For a real conversation, choose **Car won’t start**. Try “12.8”, “Before starting”, “At rest, loads off”, “Silence”, “No warnings dont have an immobilizer”, then “No”. A single answer advances only the current question. **Not tested** gives a short handoff for a workshop. Tap F, 30, 50 and G to explore the diagram. Report **Running now** to return to charging checks. Earlier starter observations remain in the summary.

**Fuse protection.** F represents a control fuse in this example. The main cable has a separate route and its protection varies by vehicle. A missing command leads to a fuse question. In chat, a suspicion, a visual check, a test result and a repeat failure have different meanings. A confirmed blown fuse pauses checks. Use Undo to correct a mistaken report. Start a new case after repairs. A fuse reading cannot replace a battery reading.

The board represents a simplified conventional pre-engaged starter. The personalized meter accepts battery-post readings. Start signal is a separate reported workshop observation. Use the actual vehicle diagram for identifiers and start logic. Never bridge the terminals, bypass an interlock or reach into an engine during a start attempt.

## Use the local chat

For an existing installation of Ollama and gemma4:e4b, run this on Ubuntu with Python 3.10 or later.

~~~sh
python3 ~/Downloads/OneMoreTest13.zip
~~~

If you extract the source, use `python3 preview.py` in the OneMoreTest13 directory. Stop the local session with Ctrl+C. Use the complete terminal URL, including its fragment, if the browser did not open.

| Option | Effect |
| --- | --- |
| `--setup` | Installs missing local runtime and weights. On x86-64 Linux it uses curl, tar and zstd for a pinned, checksum-verified Ollama archive if no executable or running service exists. The initial downloads are several GB. |
| `--ollama MODEL` | Selects a local model that supports structured chat. Add --setup to obtain missing weights. |
| `--offline` | Runs the local guide without a model. Omit --tuned in this mode. |
| `--tuned` | Enables an optional local CPU helper to select a relevant technical section with a small trained Gemma adapter. Use with --manuals to include indexed pages. |
| `--manuals` | Download the verified publisher PDFs once. This option requests a download even if you also choose offline mode. |
| `--no-browser` | Prints the URL and leaves opening the tab to you. |
| `--live-test` | Runs eight scripted conversations with actual inference in one local tab. Stops on demand. Save results exports the current JSON. |
| `--test` | Runs Python contract tests from the ZIP and six JavaScript suites if Node.js is available. These checks do not download or use a live model. |

An existing Ollama instance at 127.0.0.1 port 11434 keeps its own settings. The launcher can start a loopback-only process with OLLAMA_NO_CLOUD=1 and stop it on exit. Never expose the local preview server to the network. The archive contains no weights or API keys. For a test with no downloads, try --offline. Python needs no third-party packages for inference. Re-training the separate synthetic classifier requires the dependencies imported by train_model.py.

## Technical library

Start the local ZIP once with --manuals. The launcher fetches the three English PDFs directly from the publishers (about 31 MB), verifies their SHA-256 digests and page counts, and uses pdftotext from poppler-utils. It stores only those editions under ~/.cache/one-more-test/manuals. Later launches reuse that cache. Remove those copies to return to the short bilingual guides. A failed download or changed edition leaves its guide available. No manufacturer PDF is bundled in this release.

| Reference | Where to start | What it helps explain |
| --- | --- | --- |
| [DENSO Starter & Alternator Manual](https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf#page=29) | 29, 32–33, 37, 55–57, 59 | Missing start request, protection, solenoid, drive, charging paths |
| [Fluke Diagnosing voltage drop](https://media.fluke.com/d2ea9167-56d8-4bc4-b4cb-b1060066c4e0_original%20file.pdf#page=3) | 3–4 | Why working current matters to a voltage drop |
| [GS Yuasa Battery Testing & Warranty Handling](https://academy.gs-yuasa.eu/wp-content/uploads/2019/03/Battery-testing-warranty-handling.pdf#page=11) | 11, 13 | How charge and cold cranking ability differ |

**Manuals** searches all indexed pages. Try “fusible link”, “conductance” or “magnetic switch”. English and Bulgarian topic cues link chat to 13 reviewed sections. A matching explanation and, when available, a short passage from the local PDF go into the current Ollama request. Loading a manual leaves the Ollama weights unchanged. Open **Sources** to verify the page. A technical explanation is separate from the observed measurements. The app can show a reviewed summary if it declines a generated reply. The vehicle manual determines exact wiring, specifications and fuse positions. The local user PDF list is separate from this cache.

## Trained guide

~~~sh
python3 ~/Downloads/OneMoreTest13.zip --manuals --tuned
~~~

Look for **Tuned guide** under the assistant title. In **Manuals**, enter “What runs down the little wire when I twist the key?” and press Enter. The suggestion points to DENSO page 33. Try the same question in chat. The tuned path is for matching an explanation when the regular lookup has no specific match. Wrong suggestions are possible. Check the citation and the vehicle manual. A suggested topic cannot change a meter reading, select a real probe or override a safety decision.

The optional reader needs local access to the pinned gemma4:e4b edition, its GGUF file and the matching llama-server. The tested Ubuntu runtime is Ollama 0.40.26. It reads the same model on CPU in a separate loopback process. This can take extra time and RAM, particularly on the first turn. If the console says **Tuned guide unavailable**, the original search and Ollama chat remain available. Remove --tuned to avoid the extra process.

The training set contains 172 original synthetic questions with one label each. We chose the rank, learning rate, checkpoint and minimum score gap on another 33 questions. The base language model stays frozen. The reader takes the last hidden vector from Gemma 4 E4B. A rank-6 update with 15,420 learned values adjusts ten rows of the output projection for this one decision. Nine labels point to reviewed sections and one means other. The adapter is applied inside this application. It does not update the installed Ollama model or train on the imported PDF files, case history or user conversations.

On 66 separate synthetic questions the production reader got 20 correct with the unadapted ten-token choice. The adapted choice got 49 correct. Requiring a score gap of at least four and dropping “other” yielded 35 suggestions, of which 30 were correct. The other 31 questions received no suggestion from this selector. This small authored evaluation measures topic choice only. It does not compare the two app versions or estimate diagnostic reliability on vehicles. The actual chat also applies explicit routing and safety rules.

The three guide-*.tsv files contain the examples. See guide-evaluation.json for the predictions, including mistakes. To reproduce the fit, extract the archive and run the following command from the source directory with NumPy and the pinned model available. Use a fresh output folder to keep the shipped adapter intact. The separate training reader uses the CPU library’s default weight packing. To reduce memory pressure while Ollama is running, the app memory-maps the original file and disables repacking. This can slightly change scores. The training_reader_check record gives the original comparison (21 of 66 before, 49 of 66 after). All main test results use the app setting on the same questions with no further fitting. Numeric results may vary with the runtime.

~~~sh
python3 fit_guide.py --output ~/omt-experiment
~~~

## Try this in English

1. Say *The lights flicker at idle*. Reply naturally or tap a choice.
2. Give the engine state and the timing of the measurement. If the car now runs after a recharge, tell the assistant. Earlier readings stay separate.
3. For a reproducible synthetic case in a **new chat**, paste *Conventional 12 V. Engine running. Same conditions. PN 12.2 V AC 12.4 V AP 0 V NC 0.20 V*.
4. Ask *Should I take the alternator out?* or *What should I ask the garage for?* Compare the explanation with the signed readings and the evidence still missing.
5. For hands-on practice with virtual probes, choose **Guided meter**. Choose DC volts and a loaded engine state, drag or tap each lead, then record the reading. Case 04 uses the same four voltages. The simulator and personal logs are separate.

### Boundaries

Every accepted message, including a single zero, a quick reply, an explanation request and a blocked suggestion, is routed to local Ollama in model mode. The local guide displays urgent stops immediately and suppresses generated advice on these turns. The model may suggest a missing observation with a literal quote. Only the measurement logic can enter values or confirm comparable conditions. It handles polarity, units, inconsistent readings, data from different runs, access warnings and probe placement. The model explains the case and answers follow-ups. Its text can still be wrong. Filters can also reject good answers. If the service fails or an answer is rejected, the guide remains available.

The model gets a compact record of confirmed facts. Open questions can include the first and most recent turns. New readings and short updates use compact context to avoid mixing old and new values. The client waits up to 75 seconds. Stop or Escape cancels a pending reply. A newer message can supersede an earlier one. Clicking the model control can switch to instant guide mode. New case, Undo, changing units, dragging a probe and other controls are local actions.

The signed balance for comparable readings is **AC − PN = AP + NC**. Each pair means red minus black in DC volts. AC here identifies the alternator output and case. A matching sum checks consistency. It cannot establish charging current or prove that a part has failed. A local six-class classifier trained on synthetic measurements is a secondary estimate. A starting complaint has separate slots for engine off, at rest, while cranking and unknown timing. Changing the speed or load starts a separate comparison. A steady load does not imply the voltage was steady over time.

### Test coverage and data

The live replay drives the real UI with 60 English and six Bulgarian turns. It clicks buttons, uses Enter and captures the text on screen, measurements and timing. A model request, an accepted model response and an accurate diagnosis are different things. HTTP status in the export is from the application's local endpoint. The tests exercise one particular sequence per scenario. The separate offline tests include 1,536 combinations of polarity, order, units and voltage drops. No data has been validated on actual vehicles.

The tab holds the chat and readings. A refresh clears the session. Exported reports contain the conversation and readings. The app does not maintain a chat database. Local Ollama, the browser and the operating system may have their own logs. The test runner uses its own scripted inputs.

Only import trusted manuals matching the vehicle. Local PDFs use pdftotext from poppler-utils. A tab can hold up to five documents with limits of 48 MB, 1,500 pages and 8 MB of text per document. Retrieval finds matching text and can quote excerpts to local Ollama. It does not train the model. Check the original page. Printed page numbers may differ. OCR and interpreting wiring diagrams are outside this build. Reload to clear the local index and earlier replies. Publisher links open external websites.

**Scope and safety.** This is an educational prototype for a 12 V system with a single alternator. There is no vehicle connection. The app cannot determine whether a procedure is safe or diagnose the cause of stalling from a voltage snapshot. Use the vehicle-specific service documentation and qualified help. Never base a repair, purchase or safety decision on a generated reply alone.

## Diagnostic references

- [Kia fuse precautions](https://ownersmanual.kia.com/full_webhelp/NQ5SH/2026/en_GB/topics/chapter9_15.html)
- [DENSO charging circuit and fusible links](https://www.densoautoparts.com/reference-charging-system-troubleshooting/)
- [Example Ford starter relay fuse chart](https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G1574465&Uid=G1574464&buildType=web&countryCode=USA&div=f&languageCode=EN&userMarket=THA&vCode=&vFilteringEnabled=False&variantid=3927)

- [DENSO starter troubleshooting](https://www.denso-am.eu/news/starter-troubleshooting)
- [HELLA starter components and function](https://www.hella.com/techworld/us/technical/car-electronics-and-electrics/starting-and-charging-system/checking-the-starter/)

- [HELLA on battery sensing and managed charging](https://www.hella.com/techworld/uk/technical/sensors-and-actuators/intelligent-battery-sensor-%28ibs%29-ndash-design-function-and-diagnostics/)

- [DENSO on voltage drop, idle load and regulated output](https://www.denso-am.eu/news/alternator-troubleshooting)

- [DENSO diagnostic process](https://www.denso-am.eu/news/denso-techtip-diagnosing-alternator-faults-the-right-way)

- [DENSO starting checks, p. 37](https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf#page=37)
- [DENSO charging inspection, pp. 56–57](https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf#page=56)
- [VARTA testing a battery](https://www.varta-automotive.com/en/knowledge/articles/article-details/testing-the-battery---step-by-step)
- [The AA on starting symptoms](https://www.theaa.com/breakdown-cover/advice/starting-a-car)

- [RAC on jump leads and vehicle-specific precautions](https://www.rac.co.uk/drive/advice/car-maintenance/how-to-jump-start-a-car/)

## Upstream links

- https://docs.ollama.com/linux
- https://github.com/ollama/ollama/releases/tag/v0.40.26
- https://ollama.com/library/gemma4:e4b
- https://docs.ollama.com/api/chat
- https://docs.ollama.com/capabilities/structured-outputs
- https://docs.ollama.com/api/pull
- https://docs.ollama.com/faq

