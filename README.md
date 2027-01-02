# design-picker

[日本語](README.ja.md)

**Click the picture you like, ten times. Your coding agent reads your taste and designs your deck or web page.**

![Left: two designs side by side with the question "Which do you like?". Right: a proposal with sliders for brightness, text weight and liveliness](docs/images/choice.jpg)

An [agent skill](https://agentskills.io) for Claude Code and Codex. There are two ways to settle the design.

1. **Ten choices.** You see two pictures and click the one you like, ten times. A proposal then appears on the same screen. Adjust it with the sliders, say OK, and the agent builds a new design.
2. **Finished designs.** Pick one, and the agent builds on that HTML. This is the quicker way.

![A grid of 30 sample designs: slide decks, landing pages, dashboards and app screens](docs/images/samples.jpg)

It comes with <!--n:total-->146<!--/n--> finished HTML designs: <!--n:html-->81<!--/n--> slide decks and reports, and <!--n:ui-->65<!--/n--> web pages, dashboards and app screens. Each has several color themes. The ten choices use the covers of these same designs. Choosing takes no AI: you look and click.

**The sample designs, the picker screen and the skill's instructions are in Japanese.** Other languages have not been tested. Japanese fonts and line breaks are part of each design, so expect to adjust them.

Picking from the finished designs looks like this:

![Picking a design and a color, then paging through the finished deck](docs/images/demo.gif)

The picker in this clip is the real one. The agent's working time is cut out. The finished deck was made by Claude with this skill, about a fictional library, and is in [docs/example](docs/example/index.html).

## Install

| To use | You need |
|---|---|
| Ten choices | [Node.js](https://nodejs.org) 22 or later, and Chrome or Edge |
| Finished designs only | Node.js 18 or later and a web browser |

There are no npm packages to install. If your Node.js is too old, or there is no Chrome or Edge, the agent says so and opens the finished designs instead of the ten choices. Without Node.js no screen can open; you can still open `skills/design-picker/picker/index.html` in a browser yourself and choose there.

**Claude Code** (type these in the Claude conversation. When it shows the plugin, choose "Install for you")

```
/plugin marketplace add Ted0321/design-picker
/plugin install design-picker@design-picker
```

**Codex** (type these in a terminal, not in the Codex conversation)

```
codex plugin marketplace add Ted0321/design-picker
codex plugin add design-picker@design-picker
```

**Or copy the folder.** `skills/design-picker` works on its own.

```
git clone --depth 1 https://github.com/Ted0321/design-picker
cd design-picker
```

| | macOS / Linux | Windows (PowerShell) |
|---|---|---|
| Claude Code | `mkdir -p ~/.claude/skills && cp -r skills/design-picker ~/.claude/skills/` | `mkdir -Force "$HOME/.claude/skills"; Copy-Item -Recurse -Force skills/design-picker "$HOME/.claude/skills/"` |
| Codex | `mkdir -p ~/.agents/skills && cp -r skills/design-picker ~/.agents/skills/` | `mkdir -Force "$HOME/.agents/skills"; Copy-Item -Recurse -Force skills/design-picker "$HOME/.agents/skills/"` |

Then start a new session.

**Install the plugin or copy the folder, not both.** With both, it is hard to tell which version runs. If you do have both in Claude Code, start your request with `/design-picker:design-picker` to get the plugin (`/design-picker` is the copied folder).

### Update from an earlier version

| | Type |
|---|---|
| Claude Code (in a terminal) | `claude plugin marketplace update design-picker`, then `claude plugin update design-picker@design-picker` |
| Codex (in a terminal) | `codex plugin marketplace upgrade design-picker`, then `codex plugin add design-picker@design-picker` |
| Copied folder | Delete the `design-picker` folder from the skills folder, then copy it again as above |

Start a new session afterwards. The list of designs you have been shown is kept.

## Ask

| Say something like | What happens |
|---|---|
| 「この内容で資料を作って。デザインは2択で選びたい」 Make a deck from this, I want the ten choices | Two pictures open. After ten clicks you get a proposal |
| 「この内容でLPを作って。デザインは2択で選びたい」 The same for a landing page | The same, with website designs only |
| 「この内容で資料を作って」 Make a deck from this | The ten choices open, unless you say otherwise |
| 「見本から選びたい」 Let me pick a finished design | The list of designs opens. You can also say this halfway through the ten choices |
| 「デザインはおまかせで、LPを作って」 Make a landing page, you choose the design | The agent draws one for you |
| 「候補を番号で見せて」 Show me numbered options | Six options in the chat, for when you are away from the PC |

When the proposal appears, press 「これで作る」 (build this) or write "OK" in the chat. To change something, press 「ちょっと違う」 (not quite) or say so in the chat. If you close the screen, you can carry on in the chat.

### Using it with Codex

- **It asks for permission once, at the start.** Codex normally runs commands in a sandbox, which cannot open your browser. Allow the request to open the design screen and it appears.
- **You can say no.** Open the link in the chat in a browser on the same PC instead. You do not need to turn the sandbox off.
- **If the screen says 「チャットで『続けて』と送ってください」, send 「続けて」 ("continue") in the chat.** This appears when the agent has stopped waiting. Your clicks are kept, and it carries on from there.
- **Do not use it alongside Codex work you do not trust.** With Codex, your ten choices and your OK are kept in the temporary folder, where other Codex work running on the same PC can read and change them.

The result is a folder with an `index.html` you can open, edit and host anywhere. It is not a PowerPoint or Google Slides file.

In the list, a design you have already been shown does not come back until you have seen the rest of its kind. The ten choices avoid the previous round where they can; there are fewer website designs, so two rounds in a row will share some.

## Good to know

- **The ten choices take longer than picking a finished design,** and use more of your AI allowance. The agent draws a proposal, then builds a new design from scratch. When we tried it with Claude, the proposal came about a minute and a half after the tenth click, and the finished work 4 to 7 minutes after OK (one deck and one landing page). How good it looks depends on the model.
- **Google Fonts.** The picker, the samples and the pages you make load fonts from Google Fonts, so your browser contacts Google, which sees your IP address, when you open them. Offline, they fall back to fonts on your computer.
- **Nothing else is sent by the scripts.** The picker runs a small server on `127.0.0.1` only, with a one-time key in its address. It stops when you choose, cancel, close the page or run out of time (30 minutes). To check the proposal picture, Chrome or Edge runs briefly in the background with an empty profile. What you tell the agent goes to its provider as usual.
- **Kept outside the skill:** in `~/.design-picker`, a list of the designs you have been shown (`seen.json`), and your ten choices with the proposal and its picture (the `nitaku` folder, deleted the next time you use it after 30 days). When used from Codex, the ten choices are kept in your temporary folder instead, in a folder starting with `design-picker-nitaku-`. None of it is sent anywhere. Results from the list are kept for about a day in your temporary folder.
- **Decks on a phone.** A deck page is shrunk to fit the screen, so small text is hard to read. Most decks have an enlarge button (「拡大」) for that.
- **Screenshots.** The agent checks its work with screenshots if you have Node.js 22 or later and Chrome or Edge. It replaces only its own earlier screenshots, never your files.

### What has been tested

**In real use:** Windows 11 with Node.js 24 and 26, Chrome and Edge. Installing from a local copy works in Claude Code 2.1 and Codex CLI 0.180. Claude has built a deck and an admin screen with the skill from start to finish. Codex has built a three-page report from start to finish, with the design left to the agent.

**By automated tests only:** the [test workflow](.github/workflows/test.yml) passes on GitHub's Windows, macOS and Ubuntu machines. It runs the scripts on Node.js 18, 22 and 24, and clicks through the picker and takes screenshots in Chrome on Node.js 22. On Ubuntu it also opens every design at desktop width, and at phone width in the original colors.

The ten choices are new in 1.3.0. Their automated tests pass on Windows, macOS and Ubuntu, with Node.js 22 and Chrome. Real use has been on Windows 11 only: in Claude Code, one deck and one landing page went from the ten choices to the finished work. In Codex CLI, in its normal sandbox, one deck (with the permission) and one landing page (without it) also went from the ten choices to the finished work.

**Not tested:** the ten choices inside the Codex sandbox on macOS and Linux, the Codex desktop app, Safari and Firefox, real phones, and Codex finishing a piece of work from a design picked in the list. Nobody has used the skill by hand on macOS or Linux yet, including the ten choices. Reports are welcome.

## Remove

- Claude Code: `/plugin uninstall design-picker@design-picker`
- Codex: `codex plugin remove design-picker@design-picker`
- Copied folder: delete the `design-picker` folder from the skills folder.

To delete the record as well, remove the `.design-picker` folder from your home folder. If you used it from Codex, also remove the folder starting with `design-picker-nitaku-` from your temporary folder (`%TEMP%` on Windows, `$TMPDIR` or `/tmp` on macOS and Linux). To start over without removing the skill, tell the agent "forget the designs I have seen".

## License

There are two parts with separate licenses.

- **The picker, the ten-choice screen, scripts and documents** are [MIT](LICENSE).
- **The sample designs** are adapted from open-source work by other people and keep the licenses of those works (MIT, Apache-2.0 or both). [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists every author, link and change.

This project is not affiliated with those authors, or with any company or product named in the notices. The companies, people and numbers in the samples are fictional. A few samples include pictures derived from AI-generated images; their `SOURCE.md` says so.

When you publish what you made, keep every file whose name starts with `LICENSE`, and `SOURCE.md`, in the folder. This includes designs made with the ten choices: they do not copy a sample, but may use this project's page-turning base (MIT).

To add a design or run the tests, see [CONTRIBUTING.md](CONTRIBUTING.md). Changes are in [CHANGELOG.md](CHANGELOG.md).
