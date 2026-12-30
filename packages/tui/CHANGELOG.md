# Changelog

## [Unreleased]

### Added

- Added a Mnemosyne OSS group to the Memory settings tab ([#15687](https://github.com/can1357/oh-my-pi/pull/15687) by [@andrebrait](https://github.com/andrebrait))
- Added `AGENT_KILL_LABEL`, `InterruptReason` and `isInterruptReason` so hosts can tell a parent agent's kill apart from a user interrupt ([#20012](https://github.com/can1357/oh-my-pi/pull/20012) by [@nick-maderight](https://github.com/nick-maderight))

### Changed

- Task tool params accept `actualEffort`, and the session effort ceiling is a per-model `ThinkingLevelCeiling` resolver instead of a single effort ([#18780](https://github.com/can1357/oh-my-pi/pull/18780) by [@andrebrait](https://github.com/andrebrait))

### Fixed

- Fixed the `/usage` activity calendar replacing its painted history with "Usage history unavailable" when the refresh after it fails; the history stays, marked not synced ([#19896](https://github.com/can1357/oh-my-pi/pull/19896) by [@Xytronix](https://github.com/Xytronix))

## [19.9.1] - 2026-12-30

### Fixed

- Releasing a native Tern slider now updates the extension's bound value and display ([#24939](https://github.com/can1357/oh-my-pi/issues/24939)).

## [19.9.0] - 2026-12-29

### Fixed

- Fixed an issue where opening a subagent transcript from a long Tern session hid the first messages and prevented scrolling back to them.

## [19.8.15] - 2026-12-27

### Fixed

- Fixed dropped scroll requests when Tern rebuilds a pane in the same update ([#24211](https://github.com/can1357/oh-my-pi/issues/24211)).
- Fixed inline images disappearing when displayed again or lingering after being moved or removed in terminals that support Kitty graphics without placeholders, such as Konsole ([#24556](https://github.com/can1357/oh-my-pi/issues/24556)).
- Fixed deleted text remaining visible in the Tern prompt after inserting, deleting, or replacing an emoji next to another emoji ([#24128](https://github.com/can1357/oh-my-pi/pull/24128) by [@jefgen](https://github.com/jefgen)).

## [19.8.13] - 2026-12-24

### Fixed

- Terminal Markdown displays punctuation in `marks` labels literally and applies marks with a `from`/`to` range only to that range, even when the same text appears elsewhere. Use `shieldLiteral` to preserve punctuation in labels you style yourself ([#23975](https://github.com/can1357/oh-my-pi/pull/23975) by [@Xytronix](https://github.com/Xytronix)).
- In Tern extension views opened with `ctx.ui.custom`, text fields no longer show a caret while the view handles keyboard input. Clicking a field gives it keyboard focus ([#23804](https://github.com/can1357/oh-my-pi/issues/23804)).
- Code previews now syntax-highlight GLSL shader files, including `.comp`, `.vert`, and `.frag` ([#23853](https://github.com/can1357/oh-my-pi/issues/23853)).
- Fixed an issue where Tern agent views could open blank when the main chat was very long ([#24032](https://github.com/can1357/oh-my-pi/pull/24032) by [@Xytronix](https://github.com/Xytronix)).

## [19.8.7] - 2026-12-21

### Added

- Native Markdown nodes expose routed link schemes through `links`. Activating a routed link in Tern emits a `select` event with the URL, matching terminal behavior ([#23683](https://github.com/can1357/oh-my-pi/pull/23683) by [@materemias](https://github.com/materemias)).
- Use `startHost({ holdFirstFrame: true })` to open a native surface immediately while keeping Tern’s current view visible. Call `Host.releaseFirstFrame()` when the first document is ready; the hold expires after 10 seconds.

### Changed

- Annotation review wraps long lines of unstyled ASCII text faster ([#23022](https://github.com/can1357/oh-my-pi/pull/23022) by [@itskaism](https://github.com/itskaism)).
- Inline dock updates use less CPU in long sessions with settled transcript history ([#23011](https://github.com/can1357/oh-my-pi/pull/23011) by [@itskaism](https://github.com/itskaism)).

### Fixed

- Fixed resize stalls in Kitty-compatible terminals with inline images and flashing in long transcripts. The visible screen redraws immediately, and resizing again no longer waits for scrollback restoration.
- Fixed the terminal caret disappearing when a focused dialog forwards edits to an editor. Set `EditorTerm.caretFocus` to the node whose focus should also keep the editor’s caret visible ([#22064](https://github.com/can1357/oh-my-pi/issues/22064), [#22115](https://github.com/can1357/oh-my-pi/pull/22115) by [@J4ck1e2000](https://github.com/J4ck1e2000)).
- Switching away from an idle fullscreen omp window no longer triggers a false activity alert in tmux ([#23001](https://github.com/can1357/oh-my-pi/issues/23001)).
- Fixed clipped images overlapping unrelated rows when the dock is taller than the screen or during resizes that temporarily use the alternate screen ([#23018](https://github.com/can1357/oh-my-pi/pull/23018) by [@Quantum-Quasar](https://github.com/Quantum-Quasar)).
- Markdown file references now show language icons for recognized file types and a generic file icon for unknown types.
- Fixed omp reverting to its startup width shortly after a pane resize in the Herdr desktop terminal on native Windows ([#22990](https://github.com/can1357/oh-my-pi/issues/22990)).

## [19.8.5] - 2026-12-20

### Changed

- Updated the working spinner to a three-dot snake around the full Braille cell, so it is vertically centered instead of sitting high.

### Fixed

- Fixed fullscreen wheel scrolling stopping after the terminal pane lost focus in multiplexers that still deliver the wheel to unfocused panes, such as Herdr ([#23494](https://github.com/can1357/oh-my-pi/issues/23494)).

## [19.8.3] - 2026-12-19

### Breaking Changes

- `flattenLine` is no longer exported from `@oh-my-pi/pi-tui/text/sanitize`. Import it from `@oh-my-pi/pi-utils` or `@oh-my-pi/pi-utils/format` instead ([#23299](https://github.com/can1357/oh-my-pi/pull/23299) by [@pasquale95](https://github.com/pasquale95)).

### Fixed

- Rendered code no longer sends escape sequences or control characters from the source text to the terminal.
- Fixed long Tern sessions flooding slow terminals with transcript redraws, and late Tern replies leaking into the shell after exit ([#22763](https://github.com/can1357/oh-my-pi/pull/22763) by [@eggpeat](https://github.com/eggpeat)).

## [19.1.0] - 2026-11-21

### Breaking Changes

- Retired the `ComposerPreferences.completeScrollback`, `TranscriptContainer.completeScrollback`, and `Composer.setRunActive` APIs, along with the `transientChrome`, `selfClearingChrome`, and `billedChrome` options of `Composer.setRuntimeChildren`. Retirement now consistently uses the height left by on-screen chrome.
- Moved `convertImageToPng`, `convertImageToPngShared`, `cachedPngConversion`, and `imagePayloadKey` from `@oh-my-pi/pi-tui/chat/image-loading` to `@oh-my-pi/pi-tui/png-conversion`.
- Replaced `OutputSinkOptions.artifactPath` and `artifactId` with the `allocateArtifact` (`ArtifactAllocator`) callback, which allocates an artifact only when output first exceeds its inline view.
- Removed the `windows-altgr` module; Windows AltGr recovery is now provided by `translateWindowsAltGrSequence` in `@oh-my-pi/pi-natives`.

### Added

- The editor now displays described changes for `magic` mode as Markdown in the transcript while it waits for the apply model to return final diffs.
- The UI now responds to terminal `features` events without waiting for a new hello message.

### Changed

- Tool commands run inside a bash call render as nested tool cards in the bash card
- Tool activity and job titles show the brief label of a structured intent; the Spotlight inspector still exposes the full request.
- Improved transcript layout around docked reports, waiting asks, completion lists, dialogs, todo lists, subagent panels, queued messages, and other lower-screen chrome so visible content and reclaimed rows behave more predictably.
- Native chat and web search cards now present tool results and sources more clearly, including expandable page excerpts, multi-line titles, and a unified sources grid.
- Windows console VT input and AltGr handling now use the native terminal integration.
- Background jobs and running Bash commands now provide live, step-specific output for pipelines, redirects, and command stages, with controls to switch streams or follow the live output. Job cards also show the active command step and more compact metadata.
- Bash command footers now use a compact, icon-based layout for timing, exit status, job and process details, artifacts, and minimizers.

### Fixed

- Fixed the TUI freezing at 100% CPU while streaming text that begins with a blank line followed by a line containing `|`.
- Fixed the TUI freezing when charting a table whose numbers overflow (`1e400`, a `p999…` header with hundreds of digits, a `1e-300 → 1e300` change) or sit above 2^53 and differ only slightly.
- Fixed the editor freezing when a vim count is typed with hundreds of digits; counts now cap at 99,999.
- Fixed Windows input mode freezing on a key record with an impossibly large repeat count.
- Fixed backward character jump (`Ctrl+Alt+]`) at the start of a line finding the cursor's own character instead of searching earlier lines.
- Fixed light-theme detection inside Zellij when the terminal reports a light background.
- Preserved custom foreground colors and text styles in status-line segments while continuing to apply the accent color to unstyled statuses.
- Fixed transcript rows and tool cards disappearing or appearing truncated when overlays and panels were open.
- Fixed cursor flicker in kitty terminals during spinner updates.
- Preserved background colors on truncated rows while scrolling.
- Fixed WebP and JPEG images rendering as blank gaps on Kitty graphics-compatible terminals when displayed through a bare `Image`.
- Improved terminal output handling so large repaints remain row-safe and slow or unavailable terminal writers no longer freeze input.
- Preserved prefilled or hidden `__proto__` controls when ask HTML forms time out.
- A single-question ask form now submits on the first Enter press.
- Improved native-terminal ask forms so answering long questions no longer causes the entire card to resize and stall on every movement.

## [19.0.1] - 2026-11-19

### Added

- The native session sheet shows a `Local` report line (the session's `local://` directory) as a copyable field beside the ID and file ([#19778](https://github.com/can1357/oh-my-pi/pull/19778) by [@farnoy](https://github.com/farnoy))

### Fixed

- Fixed images from a previous session reappearing at the top-left of the screen after `/new` in herdr-app ([#19749](https://github.com/can1357/oh-my-pi/pull/19749) by [@jaredlyon](https://github.com/jaredlyon))
- Loop-stall diagnostics (`ui.loop-blocked`) no longer sample the JS thread while no TUI runs, such as in an external editor or after the session ends ([#19703](https://github.com/can1357/oh-my-pi/pull/19703) by [@will-bogusz](https://github.com/will-bogusz))
- Fixed the usage dashboard rendering exhausted or pressured usage rows without a quota bar (prepaid balances, spent quotas) as dim informational text; they now take the error or warning color their reported status calls for, and a spent quota with no measurable amount reads "exhausted" instead of "no data" ([#19764](https://github.com/can1357/oh-my-pi/issues/19764))

## [19.0.0] - 2026-11-18

### Breaking Changes

- Full-output references and the `[raw output: …]` footer now use `local://N.log` instead of `artifact://N`.

### Added

- Added the `btw` composer mode, including the `btwMode` theme color in all bundled themes.
- Added feature-gated native docking for runtime children, allowing components to appear only on terminals that advertise the required capability.
- Added options to preserve intraword underscores when stripping inline Markdown and to open `JobsSheet` on a selected job.
- Custom message payloads can now be excluded from model context while remaining available in normalized and restored saved entries.
- Added transcript blocks for output reported by running background jobs and services.

### Changed

- Reworked ask dialogs into a single stacked flow: the active question stays open while answered questions fold into compact summaries with their selected options visible. This applies across terminal and native interfaces and improves keyboard navigation, sizing, and host composer integration.
- Improved composer behavior while an ask dialog is pending: the composer indicates that typing there will skip the question, folds to a compact state when appropriate, and offers an explicit Skip & send action for drafts that bypass the ask.
- Added support for folded and faint composer states and clearer visual indication when the interface is awaiting an answer.
- Model search now supports `provider/model` queries, prioritizing exact provider matches and searching that provider's model IDs first.

### Fixed

- Improved background-job notices in Tern by grouping all output under one header and showing the complete lines.
- Fixed Tern composer handling of `->` and `=>` so typing them no longer unexpectedly inserts a line break.
- Fixed web search results without a synthesized answer to show each source once with a concise cleaned excerpt.
- Fixed long Tern tool-approval prompts so their details scroll within the available window and the choices and Approve/Deny controls remain visible.
- Fixed table chart unit display and change-factor calculations for measurements with scaled units.
- Fixed checkbox groups so pressing Enter with nothing selected first checks the focused box.
- Ask forms now open each question with its preselected answer, allowing Enter to accept the recommendation without replacing it.

## [18.22.2] - 2026-11-18

### Added

- `ui.loop-blocked` log records now name what held the event loop (`cause`, `causeShare`, `top`), sampled by an always-on profiler; `PI_LOOP_SAMPLER=0` turns it off

### Changed

- On Windows, terminal output is written off the JS thread, so input and rendering stay responsive while the console drains a large repaint

### Fixed

- On Windows, omp no longer freezes when the terminal stops reading its output (a hung Windows Terminal, a paused ssh client); it keeps running and catches up once the terminal reads again

## [18.22.1] - 2026-11-17

### Added

- Task tool and agent hub rows now use distinct, theme-aware colours for the main agent and subagents; themes can optionally customize the six subagent colours.
- Added word wrapping for table columns and rows, preserving hard line breaks so long table content remains readable.

### Changed

- Improved terminal UI responsiveness and reduced CPU usage while streaming long responses, monitoring the event loop, and typing with macOS spell checking enabled.
- Status account identities can now include an optional credential ID, allowing usage to be attributed to API-key accounts and cached usage to refresh when the credential changes.

### Fixed

- Images in Ask forms now render correctly in Kitty-protocol terminals, including Kitty, Ghostty, and herdr.
- Fixed model mentions followed by punctuation so they become editable chips without consuming the punctuation.
- Fixed /copy to copy the visible prose from mid-turn out:// replies, including replies sent by commands, instead of the tool's internal result text.

## [18.22.0] - 2026-11-16

### Breaking Changes

- Terminals that support output backpressure must now implement onOutputDrain(callback), which returns an unsubscribe function; terminals without backpressure can omit both pendingOutputBytes and onOutputDrain.
- Updated PlanReviewOverlay options to use PlanReviewOverlayChoice objects and report choice IDs to onPick and selectOption. Refine and Save actions now reflect plan feedback and saving behavior; removed disabledIndices and externalEditorName, and updated describe to receive DescribeContext.

### Added

- Added configurable model search placement, provider scopes, and an optional thinking-level slider to ModelPickerComponent; selected thinking levels are reported through onPick metadata. The native picker sheet now supports anchoring, scope styling, level display, and icon actions.
- Added a native plan review document and dock with editable and commentable plans, quote annotations, plan-edit notifications, Approve, Save, and Cancel actions, plus model selection.

### Changed

- Provider scopes now show only the selected provider's models when a provider is chosen, with scope cycling able to return to the full model list.
- Updated thinking-level controls to use left and right arrow keys, and refreshed the slider and footer hint presentation.
- Retitled the plan-saving overlay to “Save plan” and updated its action label.

### Fixed

- Fixed slow scrolling and typing in long agent transcripts.
- Fixed slow typing and cursor movement in drafts longer than 256 lines.

## [18.21.0] - 2026-11-16

### Added

- Added support for pasting images into `HtmlFormDialog` option notes when opened with `acceptImages`, including image attachment, removal, and access to retained images through `OptionNote.images`.
- Added live web-page and image rendering in assistant replies for supported terminals, including inline images and embedded page previews. Added the `/btw` transcript note for sharing side topics without interrupting the main conversation.

### Changed

- Improved reasoning-capability discovery so models awaiting discovery follow the session's thinking default and offer automatic thinking in addition to disabled and effort-level settings.
- Renamed the public `html-form/media` APIs to `media`, including `loadMedia`, `Media`, and `MAX_MEDIA_BYTES`.

### Fixed

- Fixed fallback model selection so roles are offered only models they can use, excluding incompatible image and speech models.
- Fixed macOS spelling assistance, autocorrect, replacements, and word completion for shell (`!`) and Python (`$`) drafts.

## [18.20.1] - 2026-11-14

### Added

- Added task counts to the Todo status line when work is assigned to multiple targets.
- Preserved pasted images when copying Composer drafts in Tern.
- Added the ability to delete the selected prompt from history by pressing Delete at the end of the Ctrl+R search field.
- Added distinct theming for Markdown links using registered extension schemes, with a muted fallback for themes that do not define the new color.
- Improved compound Bash command approval dialogs by distinguishing allowed and approval-required segments and opening at the first segment requiring approval.
- Added an optional Branch action to chat, including the `b` shortcut in the BTW history sheet.

### Fixed

- Fixed asynchronous Bash commands switching from the interpreted shell view to the raw command line.
- Improved transcript rendering when switching to a subagent, resuming a session, or rebuilding a long transcript so the newest messages appear immediately.
- Fixed Markdown task lists displaying the wrong checkbox state for completed and open items.
- Fixed iTerm2 inserting terminal resize data into the composer when reporting in-band resizes.
- Improved working-row animation while waiting for tools or models on terminals without synchronized output, including tmux 3.6.
- Fixed expanded IRC tool cards to show complete soft-wrapped output and added an expand hint to collapsed cards containing hidden text.
- Fixed premature scrolling in the `/resume` session picker when navigating near the middle of the list.

## [18.20.0] - 2026-11-12

### Added

- The Spotlight sheet of a `;`/`,` path `read` shows each part as its own section, numbered from its file's lines with its own ranking ([#18713](https://github.com/can1357/oh-my-pi/pull/18713) by [@eggpeat](https://github.com/eggpeat))

### Fixed

- Fixed `grep` tool results in ANSI and native Tern views to show a `binary matches` warning on both zero-match and matching searches ([#18988](https://github.com/can1357/oh-my-pi/pull/18988) by [@alphastorm](https://github.com/alphastorm))
- The `/resume` picker deletes sessions through the `app.session.delete` action (default Backspace or Delete) and shows its keys in the hints, so `keybindings.yml` can replace the shortcut, for example with Ctrl+D, or disable it with `[]`; a bound key that also deletes backward, such as Backspace or Ctrl+W, still edits a typed search query ([#17938](https://github.com/can1357/oh-my-pi/issues/17938), [#18961](https://github.com/can1357/oh-my-pi/pull/18961) by [@wolfiesch](https://github.com/wolfiesch))
- Typing `/job` lists the `jobs` command first again instead of jumping whole-hyphen-segment skill matches like `skill:…-job-…` above it: inner-segment skill hits now tie (rather than outrank) command-prefix matches, so the tie keeps the popup command-first ([#18891](https://github.com/can1357/oh-my-pi/issues/18891), [#18916](https://github.com/can1357/oh-my-pi/pull/18916) by [@yuzu-octopus](https://github.com/yuzu-octopus))

## [18.19.0] - 2026-11-12

### Added

- GitHub Actions watch cards now show current-step progress and can be expanded with Ctrl+O to display ordered step states and durations in ANSI and native Tern views.

### Fixed

- Fixed comparison charts mislabeling gaps against a rival column as improvements or regressions.
- Fixed Tern edit diffs showing unrelated one-line hunks and incorrect line numbers around distant changes.
- Fixed table charts incorrectly interpreting words such as “with,” “to,” and “from” in column names as comparison conditions.
- Fixed chart row names containing trailing numbers, such as “EmbeddingGemma 2” and “Jev 15,” being split or incorrectly nested.
- Fixed `read` rejecting colon-separated line ranges and displaying a single requested range as multiple rows.

### Removed

- Removed the `blocked` status from `TodoStatus`, the `blocker` field from `TodoItem`, and the `block`/`unblock` operations from `TodoOperation`.

## [18.18.9] - 2026-11-11

### Added

- Added the Sofya label for `sofya` web search results ([#18185](https://github.com/can1357/oh-my-pi/pull/18185) by [@yusufgurdogan](https://github.com/yusufgurdogan))
- The context breakdown counts instruction files and skills from the system prompt as built, matching `/context`, and lists Instruction files as its own category ([#17971](https://github.com/can1357/oh-my-pi/pull/17971) by [@c-w-z](https://github.com/c-w-z))
- Context Viewer adds an Instruction Files category and opens Skills like any other category; `ContextViewEntry.sourceMarkers` colors viewer-only source markers by category in previews and full content, and `ContextViewData.notices` lists snapshot caveats under the Overview legend ([#17971](https://github.com/can1357/oh-my-pi/pull/17971) by [@c-w-z](https://github.com/c-w-z))

### Fixed

- In Tern, an `ask` question outside a `<fieldset>` gets its own tab instead of sharing the tab of the question before it ([#18660](https://github.com/can1357/oh-my-pi/pull/18660) by [@DocksDocks](https://github.com/DocksDocks))
- The `/resume` picker shows dates of sessions older than a week in the locale from `LC_ALL`, `LC_TIME` or `LANG` instead of always using `MM/DD/YYYY` ([#18863](https://github.com/can1357/oh-my-pi/pull/18863) by [@raoulkent](https://github.com/raoulkent))
- Fixed an `ask` HTML form in Tern not taking typing after a click on its Other row or a text well while a composer draft held the keyboard: the click now hands the keys to the form, as ↑/↓ does, instead of every key still editing the draft
- Agent Hub status scopes (All, Running, Done, Parked) show icons in Tern instead of empty squares ([#18880](https://github.com/can1357/oh-my-pi/pull/18880) by [@a-glapinski](https://github.com/a-glapinski))
- Fixed streaming tables that overflow the screen staying squeezed to their header's column widths after the rows arrive ([#18909](https://github.com/can1357/oh-my-pi/pull/18909) by [@JustasMasiulis](https://github.com/JustasMasiulis))

### Removed

- Removed `estimateSkillsTokens()` and the `skillful` context-usage option; Skills tokens come from the built prompt's sources ([#17971](https://github.com/can1357/oh-my-pi/pull/17971) by [@c-w-z](https://github.com/c-w-z))

## [18.18.8] - 2026-11-11

- The live transcript reuses its per-block walk list across each frame's readers instead of rebuilding it three times per frame, so settled transcripts cost fewer short-lived allocations per frame ([#18705](https://github.com/can1357/oh-my-pi/pull/18705) by [@yuzu-octopus](https://github.com/yuzu-octopus))

### Changed

- Ask forms support notes on options: `n` on radio/checkbox rows and `Alt+n` on select menus (`app.ask.note`), with selected notes shown alongside submitted answers and notes on unchosen options marked as drafts ([#18779](https://github.com/can1357/oh-my-pi/pull/18779) by [@Shadorain](https://github.com/Shadorain))

### Fixed

- Ask form textareas edited from Tern now restart the inactivity timeout instead of submitting mid-edit
- Fixed a picture in an `ask` form staying painted on screen after the form closed ([#18693](https://github.com/can1357/oh-my-pi/pull/18693) by [@jaredlyon](https://github.com/jaredlyon))
- Fixed terminal Device Attributes replies (such as `^[[?64;1;2;4;6;17;18;21;22c`) leaking into the shell prompt on exit ([#18662](https://github.com/can1357/oh-my-pi/pull/18662) by [@asuffield](https://github.com/asuffield))

### Added

- Markdown now renders GitHub issue/PR references (`owner/repo#123`, and bare `#123` when `MarkdownTheme.githubRepo` is set) as OSC 8 hyperlinks without changing their visible text ([#13078](https://github.com/can1357/oh-my-pi/pull/13078) by [@andrebrait](https://github.com/andrebrait))
- Tool cards can now show passive model context as one sanitized, dim line, in both the terminal and native transcripts, without exposing it as a separate transcript message; expanding tools shows the full text, and the native line shows it on hover ([#13269](https://github.com/can1357/oh-my-pi/pull/13269) by [@andrebrait](https://github.com/andrebrait)).
- Added a custom OpenAI-compatible endpoint option to the setup provider list ([#12997](https://github.com/can1357/oh-my-pi/pull/12997) by [@DrB0rk](https://github.com/DrB0rk)).
- Added a provider editor to the `/models` hub for adding, editing, and deleting custom OpenAI-compatible providers (`+ Add provider…`, `Ctrl+N` / `Ctrl+E` / `Ctrl+D`); saves keep `models.yml` comments ([#13874](https://github.com/can1357/oh-my-pi/pull/13874) by [@andrebrait](https://github.com/andrebrait)).

## [18.18.7] - 2026-11-10

### Changed

- `grep` and `ast_grep` results with no matches render as one line with `0 matches` in the warning color, dropping the separate `No matches found` row ([#18700](https://github.com/can1357/oh-my-pi/pull/18700) by [@JustasMasiulis](https://github.com/JustasMasiulis))

## [19.7.1] - 2026-12-17

### Added

- Overlays can anchor directly to a node, even in another region, using `anchor={{ node, side }}`. In Tern, an overlay child keyed `end` appears at the end of the title row.
- Editors and inputs now emit a `hold` UI event and call `onHold` when TSP reports a held key listed in the component’s `hold` prop.

## [19.7.0] - 2026-12-15

### Added

- `nativeTspConnection()` now lets native hosts advertise custom features during the handshake, access the terminal’s `audio-endpoints`, and receive other replies through `onReply`.
- A `change` `UiEvent` can now carry a string `value` containing the text returned by Tern’s editor after a pasted-text chip is edited.
- Commit hashes in Markdown code spans now appear as chips with the `icon.commit` glyph and a link-colored hash.
- Set `SurfaceTemplate.holdDock` to `false` to let the inline dock follow shrinking content instead of staying at the bottom of the screen below blank rows.
- Kitty-compatible terminals that support file transfers can now load inline images from file paths instead of receiving base64 data. Enable this with `BlobFiles` and `setBlobFiles` from `@oh-my-pi/pi-tui/native/blobs`; set `PI_NO_KITTY_FILES=1` to disable it.

### Changed

- The ASCII symbol set now displays the tool icon (`icon.extensionTool`) as `#` instead of `TL`.

### Fixed

- Markdown file references now show language icons for recognized file types and retain the generic file icon for unknown types.
- Resizing now avoids stalls from off-screen Kitty images and flashing in long transcripts. The visible screen redraws immediately, and scrollback rebuilds in the background without blocking subsequent resizes.
- Fixed the terminal cursor disappearing when a focused dialog forwards edits to an editor. Use `EditorTerm.caretFocus` to specify which other node can keep the editor’s caret visible while focused ([#22064](https://github.com/can1357/oh-my-pi/issues/22064), [#22115](https://github.com/can1357/oh-my-pi/pull/22115) by [@J4ck1e2000](https://github.com/J4ck1e2000)).

## [19.6.1] - 2026-12-14

### Added

- Markdown replies now render callouts (including GitHub-style alerts), expanded details, tab panels, columns, numbered steps with status indicators, before-and-after stats, trees, cards, and an inference badge. Columns and cards appear side by side when the terminal is wide enough.
- File references such as `src/foo.ts:42` appear as compact labels and link to the file when it exists.
- Diff blocks highlight additions, deletions, and hunk headers and show the changed file’s path.

### Changed

- Markdown headings at levels 3–6 now use distinct styles instead of displaying hash marks.

### Fixed

- Tern no longer resends unchanged transcript content when forking or rebuilding long sessions, or reuploads images it already has when resuming a session.
- Fixed stray text at startup and images appearing as rows of boxes in terminals launched from a Tern shell, including editor terminals that use xterm.js.

## [19.6.0] - 2026-12-12

### Changed

- Persistent thinking now uses a single infinity symbol in the Unicode and Nerd Font presets.

### Fixed

- Fixed long sessions in Tern losing recent prompts and replies while keeping old tool cards ([#22592](https://github.com/can1357/oh-my-pi/pull/22592) by [@kevcube](https://github.com/kevcube)).

## [19.5.1] - 2026-12-11

### Added

- Set `TERN_TSP=0` to use omp’s text interface instead of Tern’s native surfaces for a single run, even when `PI_TUI_NATIVE=1` is set. This has the same effect as setting `PI_TUI_NATIVE=0`.

## [19.5.0] - 2026-12-11

### Added

- Added `Host.presentNow()` to display pending changes immediately, before synchronous work can delay the next frame.
- Added `SurfaceTemplate.coverInline` to let a view temporarily replace Tern’s inline transcript without discarding it. The covering view appears as a chat positioned at its latest message; when Tern’s `inline` feature is disabled, the view appears within the inline transcript instead.

### Fixed

- Fixed stray `$` or `$$` appearing in streamed Markdown after text that resembles the start of a math expression.
- Fixed stale-width TUI frames piling up during Windows terminal resizes, including when opening or closing Herdr’s Files panel ([#22445](https://github.com/can1357/oh-my-pi/issues/22445)).

## [19.4.11] - 2026-12-10

### Fixed

- Fixed inline images in Windows Terminal looking squashed and blurry when the profile sets a custom cell width or height (`font.cellWidth` / `font.cellHeight`): the cell shape is now read from Windows Terminal's settings ([#22385](https://github.com/can1357/oh-my-pi/pull/22385) by [@nszceta](https://github.com/nszceta)).
- Fixed images scaled to fit a width or height cap being squeezed horizontally to whole columns instead of keeping their aspect ratio ([#22385](https://github.com/can1357/oh-my-pi/pull/22385) by [@nszceta](https://github.com/nszceta)).

## [19.4.10] - 2026-12-09

### Changed

- JSON views display long arrays more compactly: scalar values appear ten per row, boolean arrays use a ■/□ strip and show counts and positions of the less common value when collapsed, and arrays spanning more than 50 rows are grouped into index ranges with previews.

### Fixed

- Fixed a pre-painted hyperlink splitting when its OSC 8 target contains Markdown-sensitive characters, such as `@` in an email-like path ([#22350](https://github.com/can1357/oh-my-pi/pull/22350) by [@nurseiit](https://github.com/nurseiit))
- Fixed an issue on Windows where the TUI could freeze and stop responding to keyboard input, including Esc, if the terminal stopped reading output ([#22230](https://github.com/can1357/oh-my-pi/issues/22230)).

## [19.4.9] - 2026-12-08

### Added

- Added `Host.renew()` to replace the document in Tern’s main view on the next frame and start at the end of the new document instead of preserving the previous scroll position.

### Fixed

- Fixed an issue where exiting while terminal output was backed up could hang or leave synchronized output enabled ([#21761](https://github.com/can1357/oh-my-pi/pull/21761) by [@asuffield](https://github.com/asuffield)).

## [19.4.8] - 2026-12-07

### Fixed

- Fixed `visibleWidth` to measure Indic conjuncts and other complex-script clusters consistently with text slicing and truncation, preventing terminal rows from misaligning or overflowing ([#22037](https://github.com/can1357/oh-my-pi/issues/22037)).

## [19.4.7] - 2026-12-06

### Fixed

- Fixed old terminal frames, with the transcript rows they rendered, staying in memory after later frames replaced them ([#22011](https://github.com/can1357/oh-my-pi/pull/22011) by [@H4vC](https://github.com/H4vC))
- Fixed omp falling back to 16 colors in a Windows console started outside a Windows Terminal shell (Win+R, shortcuts), which drew thinking text in the same color as the answer
- Fixed Tern native resume showing a blank transcript when rendered text contained a lone UTF-16 surrogate; such characters are now sent as U+FFFD ([#21891](https://github.com/can1357/oh-my-pi/issues/21891))

## [19.4.6] - 2026-12-06

### Fixed

- Fixed terminal input on Windows arriving at about 100 KB/s, which made an image pasted through the terminal (OSC 5522, e.g. Tern's Paste) take seconds; the console is now read in batches
- Fixed the mouse wheel recalling composer history instead of scrolling the terminal in inline sessions on terminals that honor alternate scroll (DEC 1007) on the normal screen, such as Kaku: it is now set only while the alternate screen is up ([#21897](https://github.com/can1357/oh-my-pi/issues/21897))

## [19.4.5] - 2026-12-05

- Fixed prompts replayed after a scrollback clear losing their OSC 133 marks, except in VS Code ([#21752](https://github.com/can1357/oh-my-pi/pull/21752) by [@rafi](https://github.com/rafi))
- Fixed closing the terminal producing a spurious "Cleanup callback failed: setRawMode failed" error on exit ([#21755](https://github.com/can1357/oh-my-pi/issues/21755), [#21774](https://github.com/can1357/oh-my-pi/pull/21774) by [@koeria](https://github.com/koeria))

### Added

- Native surfaces send program stylesheets registered with `installNativeStylesheet` to terminals with the `styles` feature, for the `el` nodes components describe; `nativeFeature(name)` reports a native terminal's features

### Fixed

- Fixed closing the terminal producing a spurious "Cleanup callback failed: setRawMode failed" error on exit ([#21755](https://github.com/can1357/oh-my-pi/issues/21755), [#21774](https://github.com/can1357/oh-my-pi/pull/21774) by [@koeria](https://github.com/koeria))

## [19.4.4] - 2026-12-04

### Fixed

- A terminal started from Kitty (Zed, VS Code, iTerm2) is no longer detected as Kitty, and terminals omp does not recognize by name (Hyper, Apple Terminal, Tabby, mintty) no longer take the identity of the terminal they were launched from
- Fixed inline images showing as empty rows in Zed's terminal when Zed was launched from a Ghostty shell ([#21733](https://github.com/can1357/oh-my-pi/pull/21733) by [@Adrastopoulos](https://github.com/Adrastopoulos))
- Fixed iTerm2 images turning into blank placeholder blocks past `tui.maxInlineImages`; iTerm2 images now stay drawn and are no longer capped ([#13675](https://github.com/can1357/oh-my-pi/issues/13675), [#21565](https://github.com/can1357/oh-my-pi/pull/21565) by [@JamieJ5926](https://github.com/JamieJ5926)).

## [19.4.3] - 2026-12-04

### Fixed

- Fixed resizes in Herdr desktop app terminals erasing their scrollback and replaying the whole transcript; they now repaint in place ([#21099](https://github.com/can1357/oh-my-pi/issues/21099), [#21569](https://github.com/can1357/oh-my-pi/pull/21569) by [@JamieJ5926](https://github.com/JamieJ5926))
- Fixed streamed thinking, tool output and edits sometimes never appearing in Tern: when Tern loses an update, the transcript is sent again in place
- Fixed output from other programs writing to the same terminal corrupting omp's escape sequences mid-write: large writes now end only between sequences
- Fixed stray program output (a library's `console.log`, native diagnostics, inherited child processes) appearing on screen or corrupting the display while omp runs; it now goes to the omp log until omp hands the terminal back
- Fixed the mouse wheel not scrolling full-screen pages without mouse reporting (`/changelog`, `/tools` and other long reports) in iTerm2, which only sends wheel arrow keys on the alternate screen once the app enables alternate scroll (DEC 1007)

## [19.4.2] - 2026-12-03

### Breaking Changes

- Moved `TerminalIdentity.glyphs` to `TerminalCapabilities.glyphs`. Glyph Protocol confirmations now notify `onCapabilities` listeners.

### Changed

- Improved terminal rendering speed and responsiveness, especially when scrolling or displaying Markdown, diffs, and full-screen transcripts ([#21365](https://github.com/can1357/oh-my-pi/pull/21365) by [@asuffield](https://github.com/asuffield)).

### Fixed

- Fixed multiline pastes in tmux with `extended-keys` enabled so they preserve line breaks without inserting stray characters or corrupting the display ([#21159](https://github.com/can1357/oh-my-pi/issues/21159)).
- Reactive values and effects now stop immediately if disposed during a refresh, such as when a `For` or `Index` list entry is removed ([#21248](https://github.com/can1357/oh-my-pi/pull/21248) by [@eggpeat](https://github.com/eggpeat)).
- Rex now shows desktop notification text instead of ringing the terminal bell and marks typos with colored wavy underlines ([#21313](https://github.com/can1357/oh-my-pi/pull/21313) by [@paulodearaujo](https://github.com/paulodearaujo)).
- Fixed inline images in Warp appearing as compressed strips by using the iTerm2 image protocol ([#21109](https://github.com/can1357/oh-my-pi/issues/21109), [#21238](https://github.com/can1357/oh-my-pi/pull/21238) by [@koeria](https://github.com/koeria)).

## [19.4.1] - 2026-12-01

### Changed

- Improved rendering performance of streaming source previews by reusing syntax highlighting for completed lines, including parallel previews that share a header and repeated grep patterns ([#21202](https://github.com/can1357/oh-my-pi/pull/21202) by [@JustasMasiulis](https://github.com/JustasMasiulis)).

### Fixed

- Fixed links with no visible text (empty, whitespace-only or image-only) disappearing when `tui.showLinkUrl` is off. These links now keep their URL suffix ([#13960](https://github.com/can1357/oh-my-pi/pull/13960) by [@pbondoer](https://github.com/pbondoer)).
- Fixed key hints ignoring a theme's `symbols.overrides` for `key.*` keys. Custom glyphs such as the Esc symbol now appear in the interrupt hint ([#20926](https://github.com/can1357/oh-my-pi/issues/20926), [#21128](https://github.com/can1357/oh-my-pi/pull/21128) by [@JamieJ5926](https://github.com/JamieJ5926)).
- Fixed edit diffs losing each line's original spacing when changed words are highlighted. Long replacements with many differing words now skip word-level highlighting so rendering stays responsive ([#21201](https://github.com/can1357/oh-my-pi/pull/21201) by [@JustasMasiulis](https://github.com/JustasMasiulis)).
- Fixed oversized bracketed pastes sending their leftover content as keystrokes after hitting the size limit. Anything past the limit is now discarded up to the end of the paste ([#21124](https://github.com/can1357/oh-my-pi/pull/21124) by [@JamieJ5926](https://github.com/JamieJ5926)).
- Fixed custom themes without a `btwMode` color failing to load. The color now falls back to `accent` ([#21185](https://github.com/can1357/oh-my-pi/pull/21185) by [@ahashim](https://github.com/ahashim)).
- Fixed JPEG, WebP and other non-PNG images leaving blank rows when written to scrollback on Kitty with in-place resize (Herdr, `PI_TUI_RESIZE_IN_PLACE`) ([#21150](https://github.com/can1357/oh-my-pi/issues/21150)).
- Fixed italic text, such as thinking blocks, showing as reverse-video standout under `screen*` terminfo sessions like byobu or GNU screen ([#21043](https://github.com/can1357/oh-my-pi/pull/21043) by [@Shra1V32](https://github.com/Shra1V32)).

## [19.4.0] - 2026-11-30

### Added

- Added an opt-in `codeFrame` option (`MarkdownOptions.codeFrame` / `MarkdownLook.codeFrame`) that draws code blocks with dashed hairlines instead of ``` fence rows and shows the language on the top line. The native view ignores this option ([#20913](https://github.com/can1357/oh-my-pi/pull/20913) by [@wapenshaw](https://github.com/wapenshaw)).
- The native renderer now shows blobs referenced by picker item and scope marks (`mark.blob`).

### Fixed

- Resizing or scrolling a long session with many edit diffs or grep results no longer re-highlights them in bursts, because the syntax highlight cache is now limited by size rather than by entry count.
- Figures and images no longer render at half resolution on Retina iTerm2 before the window is first resized ([#20979](https://github.com/can1357/oh-my-pi/issues/20979)).
- In rxvt, Shift+Insert/Delete/Home/End now register immediately and no longer swallow the next key typed ([#21121](https://github.com/can1357/oh-my-pi/issues/21121)).
- A UI computation that throws an error now keeps reporting that error on later reads instead of returning an empty value, and one failing UI update no longer stops other pending updates ([#20625](https://github.com/can1357/oh-my-pi/issues/20625)).
- On Ghostty, images in a resumed session's scrollback now appear instead of showing as blank rows ([#20523](https://github.com/can1357/oh-my-pi/issues/20523)).
- Theme names that contain path separators are now treated as unknown themes and fall back to the default, so they can no longer load files from outside the themes directory ([#20407](https://github.com/can1357/oh-my-pi/pull/20407) by [@JamieJ5926](https://github.com/JamieJ5926)).
- Fullscreen mode now keeps your reading position when a terminal resize rewraps transcript text ([#20976](https://github.com/can1357/oh-my-pi/pull/20976) by [@camjac251](https://github.com/camjac251)).
- Docked reports and prompts now shrink to fit when the dock is taller than the terminal, so their top edges stay visible ([#20788](https://github.com/can1357/oh-my-pi/pull/20788) by [@jaredlyon](https://github.com/jaredlyon)).

## [19.3.0] - 2026-11-28

### Breaking Changes

- `MarkdownLook.linkUrls` is now required. Include it when calling `setMarkdownLook`.
- Replace `TermBackendOptions.tickInterval` and `TermBackend.setReduceMotion()` with the `spinnerInterval` and `reduceMotion` options on `TermBackendOptions` or `HostOptions`. Import `DEFAULT_SPINNER_INTERVAL_MS` instead of `SPINNER_INTERVAL_MS` from `term/paint`. Custom painters can use `spinnerIndex` with `PaintContext.spinnerInterval`; a value of `0` keeps spinners still ([#20844](https://github.com/can1357/oh-my-pi/issues/20844)).

### Added

- Terminal canvas views can handle mouse clicks, movement, and scroll wheel events with `onMouse` ([#20819](https://github.com/can1357/oh-my-pi/issues/20819)).
- Native picker hosts now receive the caret `anchor` alongside the `query` range.
- Use `MarkdownOptions.linkUrls` or `MarkdownLook.linkUrls` to control whether the URL appears after the label of a named OSC 8 hyperlink ([#13162](https://github.com/can1357/oh-my-pi/pull/13162) by [@pavel-kalmykov](https://github.com/pavel-kalmykov)).
- Set `HostOptions.clear` to clear the terminal display when the renderer draws its first frame.
- Change how scrollback is handled on resize without restarting the driver using `ProcessTerminalDriver.setResizeScrollback()` or `FrameWriter.setResizeScrollback()` ([#20845](https://github.com/can1357/oh-my-pi/issues/20845)).
- Added opt-in fullscreen terminal rendering with a scrollable transcript, a pinned dock, a draggable scrollbar, character, word, and line selection, and incremental search. On exit, choose whether to append the transcript or restore the original screen unchanged ([#2040](https://github.com/can1357/oh-my-pi/issues/2040), [#2103](https://github.com/can1357/oh-my-pi/pull/2103) by [@shoucandanghehe](https://github.com/shoucandanghehe), [#20766](https://github.com/can1357/oh-my-pi/pull/20766) by [@camjac251](https://github.com/camjac251)).
- `TextEdit.paste` identifies edits produced by a bracketed paste ([#20681](https://github.com/can1357/oh-my-pi/issues/20681)).
- Use `Host.requestFrame()` to schedule a terminal frame even when the display hasn't changed ([#20704](https://github.com/can1357/oh-my-pi/pull/20704) by [@JustasMasiulis](https://github.com/JustasMasiulis)).
- Use `Host.contentInHistory(node)` to check whether the terminal has acknowledged any of a main node’s own content in scrollback, rather than just the separator above it ([#20724](https://github.com/can1357/oh-my-pi/pull/20724) by [@JustasMasiulis](https://github.com/JustasMasiulis)).
- Added the `tool.gl` symbol for GitLab to the Unicode, Nerd Font, and ASCII presets ([#20396](https://github.com/can1357/oh-my-pi/pull/20396) by [@asuffield](https://github.com/asuffield)).
- Terminal painters can attach marks that are emitted once when a row enters scrollback, without repeating on redraw.

### Changed

- Updated the dark and light theme palettes for better readability and consistency.

### Fixed

- Bottom-aligned inline docks stay on the last row during transcript updates and resizes, while prompts in short sessions no longer jump to the bottom during a resize. An explicit display reset still starts a fresh viewport ([#20912](https://github.com/can1357/oh-my-pi/pull/20912) by [@thebtf](https://github.com/thebtf)).
- Navigating question options with the arrow keys in Tern no longer scrolls the chat back to the question on every keypress.
- Editing large documents and updating or closing views with many reactive values is faster.
- Resizing panes in Herdr no longer triggers repeated redraws.
- SIXEL and iTerm2 images no longer overflow their rows, scroll the terminal unexpectedly, lose their bottom row in terminals such as xterm.js, or overlap the transcript and dock as they scroll offscreen ([#20752](https://github.com/can1357/oh-my-pi/issues/20752), [#20915](https://github.com/can1357/oh-my-pi/pull/20915) by [@eggpeat](https://github.com/eggpeat)).
- Fast Vietnamese Telex typing on Windows no longer drops or duplicates characters.
- Streaming code blocks enter terminal scrollback as their lines move offscreen, without waiting for the block to finish.
- Reduced idle CPU usage on Windows after `/restart`.
- Tern recovers more reliably when a surface is lost or a TSP response is malformed.
- Tern keeps typing responsive while the agent streams and dismisses submitted forms immediately, even when the terminal is slow to acknowledge frames.
- Inverse video styling no longer spills into padding or borders at the end of wrapped lines.
- Fixed Windows input handling so raw key records no longer appear as composer text and Windows Terminal pastes preserve the original text, including CJK characters and line breaks ([#20718](https://github.com/can1357/oh-my-pi/issues/20718)).
- With `codeIndent: 0`, code fences align with the code at column zero, so copying the full block preserves its Markdown ([#20752](https://github.com/can1357/oh-my-pi/issues/20752)).
- Avoided redraw flashes during streaming by ignoring inherited synchronized-update hints inside tmux and screen panes ([#20091](https://github.com/can1357/oh-my-pi/issues/20091)).
- Rex now uses Kitty Unicode placeholders for inline images by default. In tmux, terminals without placeholder support use SIXEL when available or skip the image instead of drawing it at the cursor ([#19830](https://github.com/can1357/oh-my-pi/issues/19830), [#19396](https://github.com/can1357/oh-my-pi/issues/19396)).
- Catppuccin, Rosé Pine, GitHub Dark, and Celestial now use their own palette text color for the composer and messages ([#16374](https://github.com/can1357/oh-my-pi/issues/16374)).

## [19.2.1] - 2026-11-25

### Breaking Changes

- Removed the public `oneLine` export from `@oh-my-pi/pi-tui/term/painters/picker`; use `flattenLine` from `@oh-my-pi/pi-tui/text/sanitize` instead.

### Added

- Added the `change` UI event for annotated images, delivered to the node’s `onChange` handler without an associated item.

### Fixed

- Panes in a background Tern tab no longer log frame-acknowledgment stall warnings.

## [19.2.0] - 2026-11-25

### Added

- Added `@oh-my-pi/pi-tui`, a terminal UI with a unified Tern Surface Protocol node tree, native and terminal rendering, reactive signals, compiler-free JSX, role-based painters and widgets, terminal input and capability support, multiplexer and image handling, resize policies, notifications, Markdown and text utilities, themes, and terminal testing utilities.
- Added checkout event support to TSP connections and hosts.
- Added `label` to editor terminal decoration ranges: replacement text drawn in place of a range on rows where it fits and the caret is outside it.

### Changed

- Hosts now report when the terminal displays the checkout itself through `checkoutShown`.
- Theme files are polled for changes, keeping live reload working when editors replace files during save.
- Terminal animations now skip unchanged frames and share redraws with streaming content; shimmer motion runs at 20 fps.

### Fixed

- Fixed streaming Tern content being unnecessarily redrawn as newly inserted when content above it changes.
- Fixed keyboard events used to open a page from being delivered to the newly opened page as well.
- Fixed detection of LaTeX blocks beginning with `\begin`.
- Fixed Cmd+A selection in terminal-forwarded editors and inputs so typing, deletion, and paste replace the selected text.
- Fixed native overlays losing alignment with their anchored fields when the fields move or share local keys.
- Fixed native menu and tree interactions being delivered to the wrong control or branch, and prevented clicks behind modal sheets from moving focus outside the modal.
- Fixed terminal-row modal sheets allowing interaction with the content behind them, incorrect click and hover targets after scrolling, and mouse settings not being restored after closing fullscreen views.
- Fixed terminal replies leaking into the shell prompt after returning from a native session, including after fatal errors.
- Improved handling of large Tern transcript redraws when resuming sessions or returning from a subagent view.
