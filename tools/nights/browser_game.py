"""Write Decompiled/Nights/browser-game.tsv and docs/assets/browser-game-status.svg.

This is about the game in browser/ (PegglePort built for the browser). It has nothing to do with the hand rebuild that
rebuilt.py and progress.py count, and it never adds to that number.

THIS IS AN ESTIMATE. The descriptions in notes.tsv and docs/nights-spec were read, but most answers are a default for the
whole class with exceptions named, not a separate check of each function against PegglePort c4a343f plus browser.patch.
The "basis" column says which: "group" is a class default, "named" is a function picked out by name or address.
AGENTS.md wants each function judged separately, so a "group" yes must not be quoted as confirmed.

yes       the running game seems to do this job; "where" names the PegglePort files for that class or function
part      some of the job is there
no        looked for and not there
unsure    not confirmed either way, so it does not count
plumbing  list, text and memory handling that C++ brings along. Left out of the total, and listed in the file

A "yes" is not a line by line comparison and not a test.
"""
import collections
import csv
from html import escape
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
HOME = ROOT / "Decompiled/Nights"

# class: (where the running game does it, answer unless the function is named below, {answer: names})
JUDGED = {
    "Board": ("sim.cpp, ui/game_screen.cpp, ui/session.cpp", "yes", {
        "no": "DrawSaverCountdown KeepsLevelLog CheatKey CheatSound LoadReplayFile KeyF",
        "part": "ReadReplay SetupBonusTexts ShowChallengeProgress MakeTitle MakeThumbnail StartLevel KeyChar",
        "unsure": "ShowHint HideHint DrawTitle ResetTexts BakeBackground BakeCannonHole AskName Removed RemoveChildren MouseLeave MoveObjectInList SortObjects"}),
    "LevelEditor": ("editor/editor.cpp, editor/screen.cpp", "yes", {
        "no": "NextFile AutoSave ShowAutoSaves SyncSettings AskCopyValues ChangeOrder NextObject Cycle StepPlace ShowKeys SetCycling Step PasteBuffer BrickWheel AskPhases SetFilter SetFilter2 AutoScroll",
        "part": "AddBrickRing ShowOrHide AddBrick AddTeleport KeyChar KeyDown Update",
        "unsure": "PlaceMovers ShowFeverParts SetPreviewMode SnapBrick SetPreview WidestPanel RefreshPanels SetPanels KeepReplay TakeBrick FlipPolys MoveMover ShowGrips"}),
    "LogicMgr": ("rules.cpp, rules_powers.cpp, sim.cpp", "yes", {
        "no": "UpdateCpuFlippers ShowTip ShowTurnText DebugText LogLevel OldLightning MakePegBasket ShowSuperDuper HelpLevel DrawFlipHelp",
        "part": "UpdateLevelStart ShowLevelDone LevelShown",
        "unsure": "ShowStylePoints GetMultiplierKind SetMultiplierKind MouseLeave StyleKinds HideTexts ClearTexts SkipLevelStart CoverBucket AddText StopSlide BlastAroundBall"}),
    "Effect": ("effects.cpp", "yes", {
        "unsure": "Copy DrawGrow DrawStreak DrawStamp DrawWobble DrawPulse DrawDot DrawFlyingObject DrawPyramidRay DrawFlameWord DrawBloom DrawPuff DrawArcMark DrawEmber DrawEmber2 DrawSmoke "
                  "DrawBat DrawOver DrawBubbles DrawSmallAnim UpdateFlip EndTop Bounce Jitter UpdateRainbow Slow1 Slow2 Slow3 UpdateFirework UpdateHoming MarkBall UpdateNext BannerPlace UpdateBanner EndBottom FollowSpring "
                  "Spiral UpdateRibbonTrail"}),
    "LoadingScreen": ("ui/nights_loading.cpp, ui/fairies.cpp, ui/screens.cpp", "yes", {"unsure": "PartShare LoadMusic StartMusic"}),
    "HelpScreen": ("ui/screens2.cpp HelpScreen", "yes", {}),
    "ProgressScreen": ("ui/nights.cpp ProgressScreen", "yes", {"no": "UpdateZs DrawZs AddZ DebugNext DebugPrevious", "unsure": "SetStep NextWaking DrawTop InitCurves"}),
    "Poly": ("physobj.cpp Poly, editor/model.cpp", "yes", {"unsure": "MoveLater GuessNormal IsBox BoxCorner"}),
    "InstituteLounge": ("ui/nights.cpp MainMenu, ui/screens.cpp MainMenu", "yes", {"unsure": "HideBubbles"}),
    "EndLevelDialog": ("ui/game_screen.cpp EndLevelDialog", "yes", {"no": "NameDone MouseMove MouseDown", "unsure": "DrawStage Update2"}),
    "Resources": ("ui/res.cpp Manifest", "yes", {}),
    "EffectMgr": ("effects.cpp", "yes", {
        "no": "SyncOld", "unsure": "Dirt SmallExplosion BigExplosion GatherIn AddCard AddWing AddSpin PyramidRay EndLong GetRibbons AddDelayed AddCentre Fountain AddFlash Burst"}),
    "InterfaceMgr": ("hud.cpp, sim.cpp", "yes", {"no": "ShowBallsLeft", "unsure": "ShooterX PickAhead ItemsLeft PreparePicture DrawPower"}),
    "ReplayFileDialog": ("ui/replay_ui.cpp SaveReplayDialog", "yes", {"no": "Colour Ticked", "part": "ShowName Save", "unsure": "Rename Update PlaceQuestion"}),
    "CharacterMgr": ("content.cpp loadCharacters, hud.cpp drawPortrait", "yes", {"unsure": "FromEnd EndFace Update Text MakePanel"}),
    "ThunderballApp": ("ui/app.cpp, ui/app2.cpp, ui/start.cpp", "yes", {
        "no": "InitTrial HandleParam WindowMessage GotReplay PassReplayOn IsBought TrialOver IsTrialKind CheckTrial TrialEnded LeaveTrialScreen TrialStage TrialLevel TrialBlocked LevelBlocked MastersInTrial BlockTrial "
              "CloseUpsell UpsellToIntro CloseTrialMessage BuyMessage DropFormat DragPlace DebugKey", "unsure": "KeyHeld MusicPlace HideBoard"}),
    "CreditsScreen": ("ui/nights.cpp CreditsScreen", "yes", {"no": "KeyChar", "part": "ReadPages MouseDown", "unsure": "UpdateShow DrawShow MoveCurve"}),
    "EditorWidget": ("editor/screen.cpp", "part", {"no": "ShowKeys"}),
    "CharacterDialog": ("ui/character_dialog.cpp", "yes", {"no": "NameDone", "unsure": "Fade"}),
    "Gun": ("gun.cpp, gunctl.cpp, render.cpp drawGuide", "yes", {"unsure": "UpdateEye UpdateTrail TurnTime IsReady ClearGuide"}),
    "Brick": ("brick.cpp, render.cpp brickMesh", "yes", {"unsure": "BendTo DropCorner DrawGrips Joined Join SnapTo PickEnd DragMid MouseDown Corners"}),
    "AIBall": ("aiscore.cpp", "yes", {}),
    "LevelScreen": ("ui/screens2.cpp LevelScreen", "yes", {}),
    "StoryScreen": ("ui/storywin.cpp, ui/screens2.cpp StoryScreen", "yes", {"unsure": "CopyScreen"}),
    "FloatingText": ("effects.cpp fxText", "yes", {"unsure": "Follow Swing AddPoint MoveBy Sync"}),
    "TrophyScreen": ("ui/screens2.cpp TrophyScreen", "yes", {"unsure": "Update DrawTrophy DrawTop"}),
    "PixelText": ("", "unsure", {"no": "DrawInfo"}),
    "SpeechBubble": ("ui/nights.cpp drawSpeechBox, ui/screens.cpp", "yes", {}),
    "MainMenu": ("ui/screens.cpp MainMenu", "yes", {"no": "KeyChar SecretDone AskDownload", "part": "Update", "unsure": "MouseDown"}),
    "LevelFileDialog": ("", "no", {}),
    "StageMgr": ("ui/stages.cpp, vfs.cpp", "yes", {"unsure": "SetNumbers"}),
    "Emitter": ("emitfx.cpp, follow.cpp", "yes", {"no": "DrawInfo", "unsure": "SetMax"}),
    "PhysObj": ("physobj.cpp, sim.cpp, editor/model.cpp", "yes", {"no": "Flags IsKind", "unsure": "XAt PlayMover"}),
    "Ball": ("physobj.cpp, physball.h, render.cpp drawBall", "yes", {"no": "Kind", "unsure": "UpdateSparks"}),
    "SlotMachineDialog": ("ui/slot_dialog.cpp", "yes", {}),
    "AdventureScreen": ("ui/screens2.cpp AdventureScreen", "yes", {}),
    "CollisionMgr": ("sweep.cpp, sim.cpp", "yes", {}),
    "Curve": ("ui/sparkle.cpp SparkCurve, emitfx.cpp", "yes", {}),
    "PlayerInfo": ("profile.cpp PlayerInfo", "yes", {"no": "SetHardware", "part": "FirstTime SetHint SeenHint2"}),
    "Profile": ("profile.cpp ProfileMgr", "yes", {}),
    "Line": ("physobj.cpp Line, editor/model.cpp", "yes", {}),
    "OptionsDialog": ("ui/dialogs.cpp OptionsDialog", "yes", {"part": "ButtonPressed"}),
    "IntroScreen": ("ui/nights.cpp IntroScreen", "yes", {}),
    "CurvedVal": ("ui/sparkle.cpp SparkCurve", "yes", {}),
    "ProfileMgr": ("profile.cpp ProfileMgr", "yes", {"no": "DropOldest Limit"}),
    "Hole": ("physobj.cpp holeContains, render.cpp", "yes", {}),
    "HighScoreMgr": ("profile.cpp HighScoreMgr", "yes", {}),
    "StageInfo": ("ui/stages.cpp", "yes", {}),
    "PegInfo": ("render.cpp drawPeg", "yes", {}),
    "DebugMgr": ("", "no", {}),
    "SmokeMaker": ("", "unsure", {}),
    "TrophyMgr": ("ui/stages.cpp TrophyMgr", "yes", {}),
    "EditVal": ("editor/model.cpp", "yes", {}),
    "StatMgr": ("", "no", {}),
    "TrophyLight": ("", "unsure", {}),
    "MyEdit": ("editor/screen.cpp", "part", {"no": "OpenCurveTool"}),
    "PopupListWidget": ("", "unsure", {}),
    "ReplayDialog": ("ui/game_screen.cpp showReplayPanel", "yes", {"no": "SetShot RightDown DrawNumber", "part": "ButtonPressed", "unsure": "HoldingSlow Update"}),
    "LightningMaker": ("", "no", {}),
    "Particle": ("emitfx.cpp", "yes", {}),
    "SmoothCurve": ("", "unsure", {}),
    "BandMatrix": ("", "unsure", {}),
    "NewUserDialog": ("ui/dialogs.cpp NewUserDialog", "yes", {}),
    "AIMgr": ("aiscore.cpp AIMgr", "yes", {}),
    "GlobalEditVal": ("editor/editor.cpp", "part", {}),
    "WidgetMover": ("ui/app.cpp updateMovers", "yes", {}),
    "SoundMgr": ("audio.cpp", "yes", {"unsure": "Duck ResetDuck"}),
    "ThunderDialog": ("ui/dialog.cpp", "yes", {}),
    "UserDialog": ("ui/dialogs.cpp UserDialog", "yes", {}),
    "ThunderCheckbox": ("ui/widgets.cpp Checkbox", "yes", {}),
    "ThunderButton": ("ui/widgets.cpp Button", "yes", {"unsure": "StartBlink"}),
    "Image": ("render.cpp grayImg, image.cpp", "yes", {}),
    "StageDialog": ("ui/game_screen.cpp showStageDialog", "yes", {}),
    "LightningRod": ("effects.cpp drawRod", "yes", {}),
    "EditDialog": ("ui/widgets.cpp EditBox", "yes", {}),
    "Sparks": ("effects.cpp drawChainBolt", "yes", {}),
    "FloatingTextMgr": ("effects.cpp fxDrawTexts", "yes", {}),
    "ContinueDialog": ("ui/session.cpp ContinueDialog", "yes", {}),
    "Mover": ("mover.cpp", "yes", {}),
    "BlendedImage": ("render.cpp put", "yes", {}),
    "LoadTimer": ("", "no", {}),
    "ImageMgr": ("ui/gfx.cpp img", "yes", {"unsure": "ClearPictures ClearUsed Put Keep"}),
    "FileDialog": ("ui/replay_ui.cpp", "yes", {}),
    "SimpleButton": ("ui/widgets.cpp Button", "yes", {}),
    "DuelStats": ("profile.cpp GameStats", "yes", {}),
    "MyLevelEdit": ("", "no", {}),
    "DialogMgr": ("ui/game_screen.cpp showStageDialog", "yes", {}),
    "CPU": ("aiscore.cpp, ui/game_screen.cpp aiTurn", "yes", {}),
    "ThunderSlider": ("ui/widgets.cpp Slider", "yes", {}),
    "CheatCode": ("", "no", {}),
    "GameStats": ("", "unsure", {}),
    "MyReplayEdit": ("ui/widgets.cpp EditBox", "yes", {}),
    "EditValObj": ("editor/model.cpp", "yes", {}),
    "Stats": ("profile.cpp GameStats", "yes", {}),
    "LevelStat": ("", "no", {}),
    "TrophyInfo": ("ui/stages.cpp TrophyMgr", "yes", {}),
    "ShotStats": ("", "unsure", {}),
    "TutorialDialog": ("", "unsure", {}),
    "Widget": ("ui/widgets.cpp", "yes", {}),
    "FeverDragon": ("", "no", {}),
    "HighScore": ("profile.cpp HighScoreMgr", "yes", {}),
    "FlashList": ("", "unsure", {}),
}
# Functions outside a class, by name
LOOSE_YES = {
    "effects.cpp": "ShakeX ShakeY RandomInCircle ResetSparks EffectLayer SetupFeverColours",
    "rules.cpp": "StyleShotName StyleShotPointsTable StyleShotByName PowerFromName PowerByName PowerOrder NextAdventureLevel HigherFirst",
    "physobj.cpp": "LineCircle Project BoxesTouch BoxesOverlap BoxSides Normalise HitPair SamePoint Wrap FloatMod StepAngle AngleGap Sign",
    "gun.cpp": "FloorF SinF CosF SqrtF",
    "ui/sparkle.cpp": "CurveChar CurveNumber CurveLetter RandomShare",
    "hud.cpp": "FormatScore EyeTarget MoveEye BucketTop CountPart",
    "ui/widgets.cpp": "SetupTripleButton MakeDialogButton MakePlayButton MakeArrowButton MakePictureButton MakeDialogFrameButton MakeTextButton MakeSmallButton MakeEditBox DrawEditBox MakeScrollBar",
    "ui/dialog.cpp": "CentreDialog ThunderFrame",
    "ui/gfx.cpp": "DrawFramedPicture DrawFrame MixColours MakeGreyFace DrawCircleCrop DrawCircle MakeStarPictures",
    "ui/app.cpp": "SlideIn SlideOut CloseScreens StartBoard ShowLevelScreen ShowLoading ShowMainMenu ShowTrophyRoom ShowStory ShowAdventureMap PlayAdventure FindOptions AnyReplays LoadResourceGroup TrophyPicture HasReplay",
    "ui/app2.cpp": "ShowEditor ShowOptions CloseOptions SwitchFullScreen AskQuit AskNewChallenge AskRestart RestartAnswer AskRestartAdventure ShowNewUser NewUserDone AskDeleteUser DeleteUserDone ShowRename RenameDone NameLevelDone",
    "ui/nights.cpp": "ShowProgress ShowIntro ShowCredits TrophyFacePlace TrophyPlace MasterPlace MasterBubblePlace",
    "ui/session.cpp": "AskContinueGame ContinueGame AskLeaveGame SyncCounters SyncPoint SyncGrade SyncPlace SyncPair SyncTotals SyncScoreLine SyncShot SyncBalls SyncEnum SyncBallRef SyncLineRef SyncLineObject",
    "audio.cpp": "PlaySong LoadMusic LoadMusicFromMemory SetMusicSpeed NoteMusicSpeed",
    "vfs.cpp": "PakShared PakOpen PakClose PakSeek PakTell PakRead",
    "ui/run.cpp": "Main LoadingThread SetWindowTitle",
    "content.cpp": "SameName ReplaceText StartsWith",
    "ui/replay_ui.cpp": "ReplayOrder",
    "editor/model.cpp": "DrawEdge SameEnds",
}
LOOSE_NO = """ShowDemo StartArcade StartReplaySaver OpenDownloadPage OpenBuyPage WriteRegistryText SexyFileDialog OpenFileThread OpenFile OpenFileThread2 OpenFile2
TrailerReplayName TrailerLevelName ShowModeTip MasterSleepZ SmoothTop SmoothBottom SmoothLeft SmoothRight SmoothEdges FadeEdgeAcross FadeEdgeDown""".split()
LOOSE_PART = ["OpenReplayFile"]
LOOSE_UNSURE = ["DrawStretched", "DrawThickEllipse", "DrawEllipse5"]
# Functions that notes.tsv leaves empty; docs/nights-spec describes them. By address.
BY_ADDRESS = {
    "gun.cpp": "403fb0 4689d0 468d00 497860 497cc0 498e70",
    "ui/game_screen.cpp": "4063b0 407320 42a440 46b6f0",
    "audio.cpp": "4082b0 42c5d0 42c6c0",
    "rules.cpp": "408460 468200 468e50 4692c0 469600 469890 46a060 46a0b0 46aa40 46be60 46f1d0 4701b0 470ea0 4713c0 471b80 471ca0 474a60 475350 475b90 476250 4762c0 476b70 466b10 40dac0 40e2c0",
    "level.cpp": "408770 428380 448dd0 448e80 491dc0 495580 497b40 499fa0 49ae60 49cb60 49de90 49ee90 4a0ed0 4a5790",
    "sim.cpp": "40adb0 40de20 40e460 4547c0 471620 4729f0 40e1e0",
    "profile.cpp": "41afb0 41b180 41b190",
    "rules_powers.cpp": "46c400 46c610 46c9c0 46d290 46e2e0 46e890 46e9c0 472060 472b10 472cb0 475060 438910 4926d0",
    "effects.cpp": "439330",
    "aiscore.cpp": "44c9d0 44dda0 44f320",
    "zen.cpp": "4766a0",
    "hud.cpp": "453170 4539d0 4634a0 463e90 463f10 464e50 465560 465650",
    "physobj.cpp, physball.h": "4923c0 4928c0 492ab0 492cd0 492f90 493390 4937f0 493950 49a4c0 49b2a0 49b460 49b7c0 4a20b0 49e980",
    "brick.cpp": "495810",
    "mover.cpp": "49d310 49d430",
    "editor/model.cpp": "493e20 4973b0 49a1d0 49ce70 49dfb0 49f9b0 4a4b90 4a6130",
    "ui/screens2.cpp": "4ba430 4cf2c0",
    "ui/screens.cpp": "4c1ea0 4c2080",
    "ui/slot_dialog.cpp": "4cba80 46e5b0",
    "ui/stages.cpp": "47c0f0",
    "ui/character_dialog.cpp": "4aa800",
}
ADDRESS_NO = "44f940"            # the quiet help for new players
ADDRESS_PART = "476ba0 4c1b00"   # half of the same help; the Masters' demo button
AREAS = [("Ball, pegs and physics", "Ball Poly Line PhysObj CollisionMgr Mover Hole Brick Gun Curve CurvedVal"),
         ("Rules, powers and computer player", "Board LogicMgr AIBall AIMgr CPU SlotMachineDialog LightningRod"),
         ("Effects and score display", "Effect EffectMgr FloatingText FloatingTextMgr InterfaceMgr PegInfo Emitter Particle Sparks SmokeMaker PixelText LightningMaker CharacterMgr Image ImageMgr BlendedImage FeverDragon"),
         ("Menus, story and windows", ""),
         ("Level editor", "LevelEditor EditorWidget EditVal MyEdit PopupListWidget GlobalEditVal LevelFileDialog MyLevelEdit EditValObj"),
         ("Developer, trial and statistics code", "DebugMgr StatMgr LoadTimer CheatCode LevelStat ShotStats GameStats")]


def read(name):
    with (HOME / name).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def judge(address, owner, name, what):
    short = address.lstrip("0")
    for where, addresses in BY_ADDRESS.items():
        if short in addresses.split():
            return "yes", where
    if short in ADDRESS_NO.split():
        return "no", ""
    if short in ADDRESS_PART.split():
        return "part", ""
    if owner:
        where, usual, others = JUDGED[owner]
        state = next((s for s, names in others.items() if name in names.split()), usual)
        return state, where if state in ("yes", "part") else ""
    for where, names in LOOSE_YES.items():
        if name in names.split():
            return "yes", where
    if name in LOOSE_NO:
        return "no", ""
    if name in LOOSE_PART:
        return "part", ""
    if name in LOOSE_UNSURE:
        return "unsure", ""
    return ("plumbing" if what else "unsure"), ""


def main():
    notes = {r["address"]: r for r in read("notes.tsv")}
    rows = []
    for r in read("rebuilt.tsv"):
        if r["rebuilt"] not in ("yes", "part", "no"):
            continue
        owner, _, name = r["name"].rpartition("::")
        state, where = judge(r["address"], owner, name, notes.get(r["address"], {}).get("what_it_does", ""))
        area = next((a for a, classes in AREAS if owner and owner in classes.split()), None)
        if not area:
            area = AREAS[0][0] if where.split(",")[0] in ("physobj.cpp", "gun.cpp", "brick.cpp", "mover.cpp", "level.cpp", "sim.cpp") else \
                AREAS[1][0] if where.split(",")[0] in ("rules.cpp", "rules_powers.cpp", "aiscore.cpp", "zen.cpp") else \
                AREAS[2][0] if where.split(",")[0] in ("effects.cpp", "hud.cpp", "audio.cpp") else AREAS[3][0]
        short = r["address"].lstrip("0")
        by_address = any(short in a.split() for a in (*BY_ADDRESS.values(), ADDRESS_NO, ADDRESS_PART))
        named = by_address or (name in " ".join(JUDGED[owner][2].values()).split() if owner else state != "plumbing")
        rows.append((r["address"], int(r["bytes_to_next"]), r["name"], state, where, area, "named" if named else "group"))
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if source:  # PegglePort's src folder: every file that is named has to exist
        for name in {re.split(r" ", w.strip())[0] for row in rows for w in row[4].split(",") if w}:
            if not (source / name).is_file():
                sys.exit(f"no such source file: {name}")
    with (HOME / "browser-game.tsv").open("w", encoding="utf-8", newline="") as stream:
        out = csv.writer(stream, delimiter="\t", lineterminator="\n")
        out.writerow(("address", "bytes_to_next", "name", "in_browser_game", "where", "area", "basis"))
        out.writerows(rows)
    draw(rows)


def draw(rows):
    needed = [r for r in rows if r[3] != "plumbing"]
    total = sum(r[1] for r in needed)
    size = collections.Counter()
    number = collections.Counter()
    for r in rows:
        size[r[3]] += r[1]
        number[r[3]] += 1
    group_yes = sum(r[3] == "yes" and r[6] == "group" for r in rows)
    share = lambda state, group=needed: 100 * sum(r[1] for r in group if r[3] == state) / max(1, sum(r[1] for r in group))
    colours = {"yes": "#43bd84", "part": "#a6d98f", "unsure": "#6f7f8f", "no": "#ed6675"}
    text = lambda x, y, s, size_=13, fill="#ded5e9", extra="": f'<text x="{x}" y="{y}" fill="{fill}" font-family="Segoe UI,Arial,sans-serif" font-size="{size_}" {extra}>{escape(s)}</text>'
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="560" viewBox="0 0 1240 560" role="img" aria-labelledby="t d">',
           '<title id="t">Peggle Nights: how much of the original is in the browser game</title>',
           f'<desc id="d">{share("yes"):.0f}% looks present, {share("part"):.0f}% partly, {share("unsure"):.0f}% not sure, {share("no"):.0f}% looks missing, by code size.</desc>',
           '<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
           '<rect width="1240" height="560" rx="26" fill="url(#g)"/>',
           text(44, 50, "THE GAME YOU CAN PLAY · ROUGH ESTIMATE AGAINST PEGGLE NIGHTS", 24, "#fff3d1", 'font-weight="700"'),
           text(44, 78, "PegglePort by mattsumi, running in the browser. Not the hand rebuild: that has its own chart and its own number."),
           text(1196, 92, f'~{share("yes"):.0f}%', 64, "#fff3d1", 'text-anchor="end" font-weight="700"')]
    x = 44.0
    for state in colours:
        width = 1152 * share(state) / 100
        out.append(f'<rect x="{x:.1f}" y="116" width="{width:.1f}" height="34" fill="{colours[state]}"/>')
        x += width
    words = {"yes": "looks present", "part": "partly there", "unsure": "not sure", "no": "looks missing"}
    for i, state in enumerate(colours):
        out += [f'<rect x="{44 + i * 290}" y="168" width="14" height="14" rx="2" fill="{colours[state]}"/>',
                text(66 + i * 290, 180, f"{share(state):.0f}% {words[state]} · {number[state]:,}")]
    for i, (area, _) in enumerate(AREAS):
        group, y, x = [r for r in needed if r[5] == area], 226 + i * 38, 330.0
        out.append(text(44, y + 16, area, 14, "#fff3d1"))
        for state in colours:
            width = 760 * share(state, group) / 100
            out.append(f'<rect x="{x:.1f}" y="{y}" width="{width:.1f}" height="22" fill="{colours[state]}"/>')
            x += width
        out.append(text(1196, y + 16, f'{share("yes", group):.0f}%', 15, "#fff3d1", 'text-anchor="end" font-weight="700"'))
    out += [text(44, 482, f"{len(needed):,} original functions, {total:,} bytes, by code size. Only green counts.", 12, "#c5bad8"),
            text(44, 502, f'Left out: {number["plumbing"]:,} list, text and memory helpers ({size["plumbing"]:,} bytes). They are listed in browser-game.tsv.', 12, "#c5bad8"),
            text(44, 522, f"ESTIMATE: {group_yes:,} of the {number['yes']:,} green answers were given to a whole group, not checked function by function. It does not mean 1:1.", 12, "#ffcf72"), "</svg>"]
    (ROOT / "docs/assets/browser-game-status.svg").write_text("\n".join(out) + "\n", encoding="utf-8")
    for state in (*colours, "plumbing"):
        print(f"{state:9}{number[state]:>6,} functions {size[state]:>9,} bytes" + (f"  {share(state):.1f}%" if state in colours else ""))
    for area, _ in AREAS:
        print(f"{share('yes', [r for r in needed if r[5] == area]):5.1f}%  {area}")
    without = [r for r in needed if r[5] != "Level editor"]
    print(f"{share('yes', without):.1f}% without the level editor")


if __name__ == "__main__":
    main()
