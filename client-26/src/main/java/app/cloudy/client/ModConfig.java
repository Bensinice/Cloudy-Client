package app.cloudy.client;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Einstellungen von "Cloudy Mods" (HUD-Widgets und Komfort-Funktionen), gespeichert in config/cloudy-mods.json. */
public final class ModConfig {
	public record Def(String id, String name, String cat, String desc) {}
	public static final List<Def> DEFS = List.of(
		new Def("fps", "FPS counter", "HUD", "Shows how many frames per second your game renders"),
		new Def("ping", "Ping", "HUD", "Shows your connection delay to the server in milliseconds"),
		new Def("coords", "Coordinates", "HUD", "Shows your X / Y / Z position in the world"),
		new Def("dir", "Compass", "HUD", "Shows which direction you are facing (N, E, S, W) and the exact angle"),
		new Def("cps", "Clicks per second", "HUD", "Counts your left and right clicks per second"),
		new Def("keys", "Keystrokes", "HUD", "Shows W, A, S, D, space and mouse buttons lighting up when you press them"),
		new Def("lyricscard", "Song card", "HUD", "Shows the Spotify cover, title and the current lyrics line on screen. Move it in the HUD editor"),
		new Def("armor", "Armor status", "HUD", "Shows your armor pieces and how much durability they have left"),
		new Def("speed", "Speed", "HUD", "Shows how fast you move in blocks per second"),
		new Def("clock", "Clock", "HUD", "Shows the time of your computer"),
		new Def("memory", "Memory usage", "HUD", "Shows how much Java memory Minecraft is using"),
		new Def("sprint", "Auto sprint", "QoL", "You sprint automatically when you walk forward"),
		new Def("zoom", "Zoom", "QoL", "Hold C to zoom in (or switch to toggle in Options). Scroll the mouse wheel to zoom closer or further"),
		new Def("freelook", "Freelook", "QoL", "Hold Left Alt to look around your player without turning your character"),
		new Def("freecam", "Freecam", "QoL", "Press F6 to fly a free camera while your player stays where it is"),
		new Def("sky", "Custom sky", "QoL", "Colors the sky, clouds and fog with your shop sky, your theme or your own color"),
		new Def("lyrics", "Spotify lyrics", "QoL", "Shows the lyrics of your Spotify song in the game. All settings are in Cloudify (key I)"),
		new Def("itemphysics", "Item physics", "QoL", "Dropped items lie flat on the ground instead of spinning in the air"),
		new Def("crosshair", "Custom crosshair", "QoL", "Replaces the crosshair with your own: style, size, gap, color and outline"),
		new Def("wingadj", "Wing size & height", "QoL", "Makes your wings cosmetic bigger or smaller and moves it up or down"),
		new Def("mousefx", "Menu mouse effects", "QoL", "Main switch for the click and cursor effects in menus"),
		new Def("mousefx_click", "Click ripple", "QoL", "A ring with sparkles appears where you click in menus (needs Menu mouse effects)"),
		new Def("mousefx_trail", "Cursor trail", "QoL", "A soft glowing trail follows your cursor in menus (needs Menu mouse effects)"),
		new Def("timer", "Timer", "HUD", "A stopwatch or countdown on your screen, with keys for start/stop and reset"),
		new Def("totem", "Totem counter", "HUD", "Shows how many Totems of Undying you carry (red at zero)"),
		new Def("hotbar", "Custom hotbar & hearts", "QoL", "Redraws the hotbar, hearts, armor and food bar in a clean style and your colors"),
		new Def("playerhead", "Player head", "HUD", "Shows your skin face in the top-left corner"),
		new Def("biome", "Biome", "HUD", "Shows the name of the biome you are standing in"),
		new Def("light", "Light level", "HUD", "Shows the light level at your feet (monsters can spawn at 0)"),
		new Def("nether", "Nether coordinates", "HUD", "Shows where you would be in the Nether or Overworld (x8 / ÷8)"),
		new Def("day", "Day counter", "HUD", "Shows the world day and the in-game time"),
		new Def("durability", "Tool durability", "HUD", "Shows how much durability the item in your hand has left"),
		new Def("arrows", "Arrow counter", "HUD", "Shows how many arrows you carry"),
		new Def("potions", "Potion counter", "HUD", "Shows how many potions you carry"),
		new Def("held", "Item counter", "HUD", "Shows how many of the item in your hand you carry in total"),
		new Def("server", "Server address", "HUD", "Shows the address of the server you are playing on"),
		new Def("session", "Play time", "HUD", "Shows how long you have been playing this session"),
		new Def("effects", "Potion effects", "HUD", "Shows your active effects and how long they last"),
		new Def("death", "Last death point", "HUD", "Shows the coordinates where you died last"),
		new Def("food", "Food & saturation", "HUD", "Shows your hunger and saturation as numbers"),
		new Def("health", "Health", "HUD", "Shows your health as a number, including absorption hearts"),
		new Def("target", "Block you look at", "HUD", "Shows the name of the block in your crosshair"),
		new Def("nohurtcam", "No hurt shake", "QoL", "The camera does not shake when you take damage"),
		new Def("tooltips", "Better tooltips", "QoL", "Item tooltips also show durability and the item ID"),
		new Def("deathpos", "Death point in chat", "QoL", "Writes your death coordinates into your chat (only you see it)"),
		new Def("autogg", "Auto GG", "QoL", "Writes your GG message once when a game ends (set the message in Options)"),
		new Def("fullbright", "Fullbright", "QoL", "Lets you see clearly in caves and at night"),
		new Def("skybox", "Skybox", "QoL", "Replaces the sky with a painted sky (Cloudy Dusk). Sun and moon are part of the picture"),
		new Def("clouds3d", "Volumetric clouds", "QoL", "Soft, fluffy 3D clouds that drift in the wind instead of the flat block clouds"),
		new Def("partychat", "Party chat", "Social", "Shows your Cloudy party chat in the game. Write with /pc <message>, invite with /party invite <name>"),
		new Def("post", "Cloud mail", "Social", "Messages from friends fly in as a little cloud. Press the Cloud mail key (default Y) to open, send with /post <name> <text>"),
		new Def("profilecard", "Profile card", "Social", "Look at a Cloudy player and press the profile key (default G) to see level, play time, badges and add them as a friend"),
		new Def("emotecombo", "Emote combos", "Social", "Two Cloudy players close together start the same combo emote within 2 seconds = shared animation"),
		new Def("petemote", "Pet emotes", "Social", "Your pet hops and spins along when you play an emote. Pets with own emotes (Steve the Dog): press B, then Tab"),
		new Def("trails", "Particle trails", "Social", "Shows trails (stars, clouds, gold sparks ...) behind you and other Cloudy players who wear one. Equip trails in the launcher shop (Effects)"),
		new Def("footprints", "Footprints", "Social", "Fading footprints in your color behind you and other Cloudy players who wear them"),
		new Def("winfx", "Win effects", "Social", "Fireworks or a cloud puff when you win a game or beat someone (needs a win effect from the shop)"),
		new Def("reactivecapes", "Reactive capes", "Social", "3D capes look wet in rain and water, icy in snow and glow in fire and lava"),
		new Def("badges", "Badges", "Social", "Shows the achievement badge of Cloudy players next to their name (pick yours in the launcher: Cloudy Pass → Achievements)"),
		new Def("waypoints", "Waypoints", "QoL", "Mark places and find them again: name and distance float in the world. Press J to add and edit. Your last death is marked too"),
		new Def("minimap", "Minimap", "HUD", "A small map of the surface around you, north is up. Shows your waypoints, but no caves, players or monsters"),
		new Def("hudprofiles", "HUD per server", "QoL", "Every server gets its own HUD. It switches by itself when you join and leave"),
		new Def("petmoods", "Pet moods", "Social", "Every pet has its own little moves: the dragon flies a loop, the cat stretches, the devil hops"),
		new Def("livingsky", "Living skybox", "QoL", "The skybox follows your real time of day and season; shooting stars at night (needs Skybox)"),
		new Def("songbubble", "Song bubbles", "Social", "Shows the song other Cloudy players listen to above their heads (they have to share it in the launcher). /song <name> opens it"),
		new Def("build", "Building helper", "QoL", "Shows circles, domes, houses and saved blueprints as see-through blocks. Press N. It never builds by itself"),
		new Def("spawnlight", "Mob light", "QoL", "Marks the ground in soft red where monsters can appear, so you know where a torch is missing"),
		new Def("sorter", "Sort chests", "QoL", "A Sort button on chests, shulker boxes and your inventory. Some servers do not allow this"),
		new Def("shulker", "Look into shulkers", "QoL", "Hold the mouse over a shulker box to see what is inside"),
		new Def("recipes", "Recipe book", "QoL", "Search any item and see how to craft it. Press R"),
		new Def("fishalert", "Fishing alert", "QoL", "A bell and a sign tell you when a fish bites"),
		new Def("petfinder", "Pet finder", "QoL", "Remembers where you last saw your dogs, cats, parrots and horses and shows the way"),
		new Def("enchinfo", "Enchantments explained", "QoL", "Tooltips say in simple words what each enchantment does"),
		new Def("toolwarn", "Tool warning", "QoL", "Warns you before your tool breaks"),
		new Def("chestnames", "Chest names", "QoL", "Give chests a name that floats above them. Look at one and press U"),
		new Def("cooldowns", "Cooldowns", "HUD", "Small rings show when ender pearls, shields and the like are ready again"),
		new Def("dmgnumbers", "Damage numbers", "HUD", "Shows how much damage your hits do"),
		new Def("hitfx", "Hit marker", "HUD", "A small cross and a soft sound when you hit something"),
		new Def("chattabs", "Chat tabs", "Social", "Sorts the chat into All, Private, Party and Server"),
		new Def("translate", "Chat translator", "Social", "Translates messages in other languages. The text is sent to the MyMemory service for that, so it is off by default"),
		new Def("helper", "Cloudy Helper", "QoL", "Press M: recipes for potions, colours, roofs, trades, goals and much more"),
		new Def("bgsave", "Save power in the background", "QoL", "Minecraft needs almost nothing while you are in another window"),
		new Def("quietmenu", "Quiet menus", "QoL", "At most 60 frames per second in the main menu, so the fan stays calm"),
		new Def("smartview", "Smart view distance", "QoL", "Sees far while flying and saves power in caves"),
		new Def("aheadload", "Faster into new land", "QoL", "Loads more land while you travel fast"),
		new Def("softstart", "Gentle start", "QoL", "Starts with a short view distance and grows, good for weak PCs"),
		new Def("reconnect", "Connect again", "QoL", "Brings you back by itself after the connection was lost"),
		new Def("scamwarn", "Scam warning", "QoL", "Warns about chat messages that want to steal your account"),
		new Def("worldbin", "Trash for worlds", "QoL", "Deleted worlds stay in the trash for 30 days"),
		new Def("homearrow", "Way home", "QoL", "A soft arrow always points home"),
		new Def("nightplan", "Before the night", "QoL", "Tells you in time when it gets dark"),
		new Def("cavethread", "Cave thread", "QoL", "Shows the way you came through a cave"),
		new Def("medicine", "Travel medicine", "QoL", "Warns when potions or milk are missing far from home"),
		new Def("trades", "Remember trades", "QoL", "Remembers which villager sells what"),
		new Def("chestpeek", "Remember chests", "QoL", "Look at a chest and see what you last had in it"),
		new Def("triplog", "Adventure review", "QoL", "Remembers your way for a map in the launcher"),
		new Def("effectend", "Before a potion ends", "QoL", "Blinks softly ten seconds before"),
		new Def("noteslist", "Collect messages", "QoL", "Shows only the newest hint, the others wait in a list"),
		new Def("placeview", "Preview when placing", "QoL", "See how stairs and fences will turn"),
		new Def("mixhand", "Mixed hand", "QoL", "Places blocks from your choice at random"),
		new Def("symmetry", "Mirror", "QoL", "Shows the other half of your building as see-through blocks"),
		new Def("middle", "Find the middle", "QoL", "Fine lines through the exact centre of the marked area"),
		new Def("compass", "Compass strip", "QoL", "Directions and waypoints in a fine line at the top"),
		new Def("friendedge", "Friends nearby", "QoL", "Small signs at the edge show where your friends are"),
		new Def("hudhide", "HUD that hides", "QoL", "Displays disappear after a few seconds. Sneak or get hurt and they come back"),
		new Def("streamhud", "HUD for viewers", "QoL", "A nicer view for videos and streams"),
		new Def("tournament", "Tournament mode", "QoL", "Only the most important displays"),
		new Def("roundstats", "Round statistics", "QoL", "Hits and best streak after a fight"),
		new Def("crossdraw", "Drawn crosshair", "QoL", "Your own crosshair, drawn dot by dot in the helper (M)"),
		new Def("crossweapon", "Crosshair fits the weapon", "QoL", "A dot for the bow, a cross for the sword"),
		new Def("hitsound", "Hit sound", "QoL", "Pling, plop or very soft"),
		new Def("fightpause", "Fight break", "QoL", "Reminds you kindly to breathe after five defeats"),
		new Def("armorcmp", "Compare armour", "QoL", "Tells you clearly which piece protects better"),
		new Def("arrowwarn", "Few arrows", "QoL", "Warns when only ten arrows are left"),
		new Def("totemwarn", "Totem used", "QoL", "Tells you clearly when your totem is gone"),
		new Def("barplan", "Hotbar by plan", "QoL", "Shows what is missing from your saved order"),
		new Def("calmfight", "Calm view in fights", "QoL", "Hides particles and shaking while you fight"),
		new Def("friendguard", "Spare friends", "QoL", "Friends get a soft blue ring and you cannot hit them by accident"),
		new Def("itemsgone", "Time for your things", "HUD", "A clock after you die, until everything is gone"),
		new Def("xpcalc", "Experience until 30", "HUD", "How much experience is missing"),
		new Def("bestfood", "Best food", "HUD", "The food in your bag that keeps you full the longest"),
		new Def("harvest", "Harvest time", "HUD", "Shows which crops are ripe"),
		new Def("animals", "Count animals", "HUD", "How many cows and sheep are around you"),
		new Def("furnace", "Furnace clock", "HUD", "Shows when smelting is done, even when you are away"),
		new Def("goal", "Collection goal", "HUD", "The bar for your goal from the helper (M)"),
		new Def("moon", "Moon", "HUD", "The moon of this night"),
		new Def("slimes", "Slime hint", "HUD", "Tells you in a swamp if slimes come tonight"),
		new Def("horse", "Horse", "HUD", "Speed, jump and life of your horse"),
		new Def("elytra", "Elytra meter", "HUD", "Height, speed and how far your rockets last"),
		new Def("counter", "Item counter", "HUD", "Counts three things of your choice (helper, M)"),
		new Def("hearts", "Hearts as a number", "HUD", "Your life as a number or a bar"),
		new Def("realclock", "Clock with alarm", "HUD", "The real time and an alarm (helper, M)"),
		new Def("ring", "Quick ring", "QoL", "Press Z: photos, notes, waypoints and more in one circle"),
		new Def("deathhelp", "Help after dying", "QoL", "Shows what happened and where your things are"),
		new Def("pauseinfo", "Pause overview", "QoL", "Play time, clock and friends in the pause menu"),
		new Def("chatkeep", "Keep the chat", "QoL", "The chat stays when you switch servers"),
		new Def("chatnames", "Friends in colour", "QoL", "Every friend gets their own colour in the chat"),
		new Def("chatheads", "Chat heads", "QoL", "The face of the person in front of the message (a dot in 1.21.4)"),
		new Def("chestsearch", "Search in chests", "QoL", "A small search field above every chest"),
		new Def("dragmove", "Move by dragging", "QoL", "Hold Shift and the mouse button and drag over items"),
		new Def("lastrecipe", "Last recipe", "QoL", "One click puts the last recipe back on the crafting table"),
		new Def("bigbook", "Easy reading", "QoL", "Books in large letters"),
		new Def("journey", "Travel picture", "QoL", "A short, calm picture when you change the dimension"),
		new Def("softclick", "Soft menu sounds", "QoL", "Gentle chimes instead of clicks, matching the time of day"),
		new Def("leaves", "Seasonal leaves", "QoL", "Leaves drift from the trees, pink in spring and colourful in autumn"),
		new Def("breath", "Cold breath", "QoL", "Little clouds when you breathe in the snow"),
		new Def("steps", "Footprints", "QoL", "You and the animals leave tracks in the snow"),
		new Def("puddles", "Puddles", "QoL", "Small shiny puddles while and after it rains"),
		new Def("fireflies", "Fireflies", "QoL", "They glow by the water on warm nights"),
		new Def("chimney", "Chimney smoke", "QoL", "Smoke rises from houses with an oven or a campfire"),
		new Def("campfire", "Nicer campfires", "QoL", "More sparks above a campfire"),
		new Def("handlight", "Light in your hand", "QoL", "A torch lights the way while you hold it (only on your screen)"),
		new Def("waves", "Waves on the beach", "QoL", "Water runs softly onto the sand and back"),
		new Def("candles", "Candle glow", "QoL", "Tiny flickers around candles"),
		new Def("cavedust", "Cave dust", "QoL", "Fine dust deep under the ground"),
		new Def("glitter", "Glittering ice", "QoL", "Small sparkles on snow and ice in the sun"),
		new Def("biometitle", "Biome title", "QoL", "Shows large where you are when you arrive"),
		new Def("calmworld", "Calm world", "QoL", "One switch for very little motion and few particles"),
		new Def("goldhour", "Golden hour", "QoL", "Tells you when the light is great for photos"),
		new Def("photoinfo", "Remember photo places", "QoL", "Saves place, biome and friends with each photo for the launcher"),
		new Def("soundmix", "Sound volumes", "QoL", "Set the volume of steps, animals, rain and more one by one, or mute single sounds (key M)"),
		new Def("placemusic", "Music for the place", "QoL", "Calm music at home, mysterious music deep in caves"),
		new Def("talkduck", "Quieter while talking", "QoL", "Music gets quieter while someone speaks in a Cloudy call"),
		new Def("cavesound", "Cave sounds", "QoL", "Drops and echo, depending on how big the cave is"),
		new Def("woodsound", "Morning forest", "QoL", "Birds, brook and leaves that match the biome"),
		new Def("roofrain", "Rain on the roof", "QoL", "Indoors the rain sounds muffled and cosy"),
		new Def("bestmoment", "Best moments", "QoL", "Tells the launcher about wins and narrow escapes for clips"),
		new Def("backpack", "Back items", "Social", "A backpack, a quiver or a guitar on your back (only you see it for now)"),
		new Def("facewear", "Glasses and masks", "Social", "Sunglasses, a diving mask or a fox mask (only you see it for now)"),
		new Def("aura", "Auras", "Social", "Soft glow, petals, snow, embers or sparkle around you (only you see it for now)"),
		new Def("nameplate", "Name tag style", "Social", "Your own name above your head in color, with stars or hearts (only you see it for now)"),
		new Def("entrance", "Grand entrance", "Social", "You and other Cloudy players arrive with a little cloud, stars or snow"),
		new Def("petname", "Pet name", "Social", "Give your pet a name that floats above it (seen in third person)"),
		new Def("petroam", "Pet walks freely", "Social", "Fox, owl, penguin, whale, rabbit, bee and ghost walk or fly next to you, in first person too"),
		new Def("petroamall", "All pets walk freely", "Social", "Cat, dog, dragon and devil also leave your shoulder"),
		new Def("pethabits", "Pet habits", "Social", "The owl is sleepy by day, the ghost gets shy when you look at it"),
		new Def("petplay", "Pets play together", "Social", "Two pets that meet chase each other"),
		new Def("petgift", "Gifts from your pet", "Social", "Now and then it shows you a flower or a pebble and collects it in the diary"),
		new Def("petbook", "Pet diary", "Social", "First day, favourite place and journeys together"),
		new Def("petsleep", "Pet sleeps next to you", "Social", "When you go to bed, your pet curls up beside you"),
		new Def("acc", "Accessories", "Social", "Scarf, gloves, ears and more that you picked in the launcher"),
		new Def("idlepose", "Idle poses", "Social", "When you stand still you check your watch, stretch or tap your foot"),
		new Def("fishsit", "Sit while fishing", "Social", "You sit down at the edge as soon as you wait for a fish"),
		new Def("scoutpose", "Lookout pose", "Social", "Hand above your eyes while you zoom"),
		new Def("buildpose", "Builder pose", "Social", "You hold a plan in your left hand while building"),
		new Def("emotemoment", "Emote for the moment", "Social", "Suggests cheering when you win (key O)"),
		new Def("groupdance", "Join emotes", "Social", "Join a nearby player's emote in the same rhythm (key O)"),
		new Def("bubbles", "Speech bubbles", "Social", "Chat messages float above the player for a moment"),
		new Def("moodsign", "Mood symbol", "Social", "A small symbol above your head, choose it in the helper (M)"),
		new Def("friendfx", "Greetings from friends", "Social", "A heart or star flies across your screen when a friend sends one"),
		new Def("friendmeet", "Sparks when you meet", "Social", "Small sparks when a friend comes close"),
		new Def("clubcolor", "Group colour on names", "Social", "Everyone in your group has the same edge on their name"),
		new Def("phone", "Phone screen", "QoL", "Shows your position and items on the Cloudy phone page while it is open"),
		new Def("cinema", "Cinema screen", "Social", "Watch clips together on a big screen in your world"),
		new Def("byewave", "Wave goodbye", "Social", "A small wave where a player nearby left the server"),
		new Def("petmusic", "Pet moves to music", "Social", "It sways along while a song is playing"),
		new Def("petcare", "Pet and feed", "Social", "Press V to pet your companion, with food in your hand you feed it"),
		new Def("petguard", "Pet watches over you", "Social", "Your pet warns you when you are low on hearts or food"));
	private static final Map<String, Boolean> on = new HashMap<>();
	/** Eigene Position je Widget: {x, y} als Anteil der Fenstergroesse (0..1, linke obere Ecke), {s} Groesse. */
	public static final Map<String, float[]> pos = new HashMap<>();
	public static float scale = 1f;
	public static boolean top = true, menu = true;
	/** Sprache der Cloudy-Menues: 0 wie Launcher, 1 Deutsch, 2 Englisch. */
	public static int menuLang = 0;
	public static final String[] LANGS = {"Automatic", "Deutsch", "English"};
	/** Lyrics: 0 = gross am Himmel (oben), 1 = klein und nah (unten); Zeitversatz in ms. */
	public static int lyricsMode = 0, lyricsOffset = 0, lyricsLife = 1600, lyricsCur = 0, lyricsOld = 3, lyricsFont = 0, lyricsFx = 0;
	public static int cloudMode = 0, cloudCol = 0;
	public static final String[] CLOUD_MODES = {"Vanilla", "Match sky", "Custom color"};
	public static int bgStyle = 0, skySrc = 0, skyCol = 3, skyStr = 100;
	public static final String[] BG_NAMES = {"Clean", "Theme scene"}, SKY_SRC = {"Shop sky", "Theme color", "Custom color"};
	public static void skyReset() { skyBeat = 0; skySrc = 0; skyCol = 3; skyStr = 100; cloudMode = 0; cloudCol = 0; fogMode = 0; fogCol = 9; fogDist = 2; save(); }
	public static final String[] LPOS = {"Words in world (3D sky)", "Near hotbar", "Top center", "Screen center", "Left list", "Words (flat)", "Chrome letters (3D)"};
	public static final String[] LFONT = {"Extended", "Poppins", "Minecraft", "Montserrat", "Kanit", "Fredoka", "Unbounded", "Bebas Neue", "Pacifico", "Caveat"}, LFX = {"Glow", "Shadow", "Outline", "None"};
	public static void lyricsReset() { lyricsMode = 0; lyricsOffset = 0; lyricsLife = 1600; lyricsCur = 0; lyricsOld = 3; lyricsFont = 0; lyricsFx = 0; lyricsMotion = 0; lyricsAlpha = 100; lyricsSize = 100; lyricsCard = true; lyricsReveal = 0; lyricsSkyOnly = false; save(); }
	/** Farbauswahl fuer die Lyrics (Index): 0 Weiss, 1 Theme, 2 Gelb, 3 Hellblau, 4 Rosa, 5 Mint, 6 Orange, 7 Violett, 8 Rot */
	public static final String[] LCOL_NAMES = {"White", "Theme", "Yellow", "Sky blue", "Pink", "Mint", "Orange", "Violet", "Red", "Custom"};
	public static final int[] LCOL = {0xFFFFFF, -1, 0xFFE866, 0x9FD3FF, 0xFF9ECF, 0x8CF5C8, 0xFFA45C, 0xC09CFF, 0xFF6B6B, -2};
	/** Eigene Farben (Farbwaehler) je Ziel: 0 Lyrics aktuell, 1 Lyrics gesungen, 2 Himmel, 3 Wolken. */
	public static final int[] pick = {0xFFFFFF, 0x9FD3FF, 0x9FD3FF, 0xFFFFFF, 0xBFD9F2, 0x1B2236, 0x9FD3FF, 0xFF4D6D, 0x9FD3FF, 0xF2A24B, 0xFFFFFF};
	/** Nebel: 0 Vanilla, 1 Aus, 2 Eigene Farbe; fogDist 0..4 = 50%..200%. Favoriten: Sterne auf den Mod-Karten. */
	public static int fogMode = 0, fogCol = 9, fogDist = 2;
	public static final String[] FOG_MODES = {"Vanilla", "No fog", "Custom color"}, FOG_DIST = {"50%", "75%", "100%", "150%", "200%"};
	/** Eigene Hotbar: Stil 0 Dunkel, 1 Theme, 2 Eigene Farbe; Herzen: 0 Vanilla, 1 Theme, 2 Eigene Farbe. Lyrics-Bewegung: 0 Schweben, 1 Fallen. */
	public static int hbStyle = 1, hbCol = 9, hbSel = 1, heartMode = 1, heartCol = 9, armCol = 1, foodCol = 9, lyricsMotion = 0, lyricsAlpha = 100, lyricsSize = 100, skyBeat = 0;
	public static boolean lyricsCard = true, crossOutline = true, crossDyn = true;
	public static int crossStyle = 0, crossSize = 5, crossThick = 1, crossGap = 2, crossCol = 1;
	/** Herzen: Stil, Animation, Groesse in %, Versatz in Pixeln. Timer: Modus, Countdown-Sekunden, Zehntel anzeigen. */
	public static int heartStyle = 0, heartAnim = 3, heartScale = 100, heartDx = 0, heartDy = 0, timerMode = 0, timerCount = 300;
	public static boolean timerTenths = true;
	public static final String[] HEART_STYLE = {"Classic", "Round", "Pixel", "Bar"}, HEART_ANIM = {"Off", "Wave", "Pulse", "Low HP shake"}, TIMER_MODE = {"Stopwatch", "Countdown"};
	/** Zoom: halten oder umschalten, Stufe (wird gespeichert), Mausempfindlichkeit beim Zoomen verringern. AutoGG: Nachricht. Cloudify: Theme. */
	public static boolean zoomHold = true, zoomSens = true;
	/** 3D-Lyrics: 0 = Woerter erscheinen einzeln beim Singen (mit Bewegung) und verschwinden danach direkt, 1 = klassisch (ganze Zeile, weicht zurueck). skyOnly = Phrasen nur hoch im Himmel. */
	public static int lyricsReveal = 0, skyboxId = 0, cloudsAmount = 45, cloudsSize = 100, cloudsLength = 100;
	/** Leistungsprofil: 0 Akku, 1 Ausgewogen, 2 Max FPS (-1 = nie gewaehlt). perfFromCfg = zuletzt aus dem Launcher uebernommener Wert. */
	public static int perfProfile = -1, perfFromCfg = -1;
	/** Dunkles Inventar aus dem Launcher (Einstellung „Dunkles Inventar“, Standard an) – helle Titel in Inventaren. */
	public static boolean invDark = false;
	public static boolean lyricsSkyOnly = false;
	public static final String[] LREVEAL = {"Word by word", "Whole line (classic)"};
	public static float zoomLevel = 3f;
	public static int autoggMsg = 0, cfTheme = 0;
	public static final String[] GG_MSGS = {"gg", "GG", "gg wp", "Good game!"};
	public static int wingSize = 100, wingY = 0; // Prozent / Schritte zu 0,02 Bloecken (positiv = hoeher)
	public static final String[] HB_STYLE = {"Dark", "Theme", "Custom color"}, HEART_MODE = {"Vanilla", "Theme", "Custom color"}, LMOTION = {"Float", "Fall", "Rise", "Drift", "Pop", "Wave", "Shake", "Slam"}, BEAT = {"Off", "Subtle", "Strong"};
	public static void hotbarReset() { hbStyle = 1; hbCol = 9; hbSel = 1; heartMode = 1; heartCol = 9; heartStyle = 0; heartAnim = 3; heartScale = 100; heartDx = 0; heartDy = 0; armCol = 1; foodCol = 9; pick[5] = 0x1B2236; pick[6] = 0x9FD3FF; pick[7] = 0xFF4D6D; pick[8] = 0x9FD3FF; pick[9] = 0xF2A24B; save(); }
	/** Tastenkuerzel je Mod (GLFW-Code, fehlt = keins). */
	public static final java.util.Map<String, Integer> keys = new java.util.LinkedHashMap<>();
	public static String keyName(int code) {
		try { return com.mojang.blaze3d.platform.InputConstants.Type.KEYBOARD.getOrCreate(app.cloudy.client.compat.GLFW.toScan(code)).getDisplayName().getString().toUpperCase(); } catch (Throwable t) { return "KEY " + code; }
	}
	public static final java.util.Set<String> favs = new java.util.LinkedHashSet<>();
	public static void toggleFav(String id) { if (!favs.remove(id)) favs.add(id); save(); }
	public static int lcol(int i, int t) { i = Math.max(0, Math.min(LCOL.length - 1, i)); int v = LCOL[i]; return v == -1 ? (Theme.accent & 0xFFFFFF) : v == -2 ? pick[t] & 0xFFFFFF : v; }
	public static String colName(int i, int t) { return i == LCOL.length - 1 ? String.format("#%06X", pick[t] & 0xFFFFFF) : LCOL_NAMES[Math.max(0, Math.min(LCOL.length - 1, i))]; }
	private static boolean loaded;

	private static Path file() { return FabricLoader.getInstance().getConfigDir().resolve("cloudy-mods.json"); }

	private static final java.util.Set<String> NEW_ON = java.util.Set.of("friendfx", "friendmeet", "acc", "idlepose", "fishsit", "scoutpose", "buildpose", "emotemoment", "groupdance", "moodsign", "byewave", "build", "recipes", "chestnames", "shulker", "enchinfo", "toolwarn", "petname", "petcare", "ring", "deathhelp", "pauseinfo", "chatnames", "chestsearch", "lastrecipe", "bigbook", "photoinfo", "bestmoment", "soundmix", "placemusic", "talkduck", "roofrain", "petroam", "pethabits", "petplay", "petgift", "petbook", "petsleep", "petmusic", "clubcolor", "phone", "cinema");
	/** Zahlen und Texte der neueren Mods (Auswahl je Mod). */
	private static final Map<String, Integer> nums = new HashMap<>(); private static final Map<String, String> strs = new HashMap<>();
	public static int num(String k, int def) { load(); return Math.max(0, nums.getOrDefault(k, def)); }
	public static void setNum(String k, int v) { load(); nums.put(k, v); save(); }
	public static String str(String k) { load(); return strs.getOrDefault(k, ""); }
	public static void setStr(String k, String v) { load(); strs.put(k, v); save(); }
	public static boolean isOn(String id) { load(); Boolean b = on.get(id); return b == null ? (id.equals("helper") || id.equals("worldbin") || id.equals("scamwarn") || id.equals("lyrics") || id.equals("sky") || id.equals("freelook") || id.equals("freecam") || id.startsWith("mousefx") || id.equals("itemphysics") || id.equals("lyricscard") || id.equals("playerhead") || id.equals("clouds3d") || id.equals("partychat") || id.equals("post") || id.equals("profilecard") || id.equals("emotecombo") || id.equals("petemote") || id.equals("petmoods") || id.equals("waypoints") || id.equals("trails") || id.equals("footprints") || id.equals("winfx") || id.equals("reactivecapes") || id.equals("badges") || id.equals("livingsky") || NEW_ON.contains(id)) : b; } // Lyrics und die volumetrischen Wolken sind standardmaessig an
	public static void set(String id, boolean v) { load(); on.put(id, v); save(); }
	/** Nur das HUD (an/aus, Plaetze, Groesse) fuer Codes und Server-Profile. */
	public static JsonObject hudSnapshot() {
		load(); JsonObject o = new JsonObject(), p = new JsonObject(); var a = new com.google.gson.JsonArray();
		for (Def d : DEFS) if (d.cat().equals("HUD") && isOn(d.id())) a.add(d.id());
		for (var e : pos.entrySet()) { var q = new com.google.gson.JsonArray(); for (float v : e.getValue()) q.add(Math.round(v * 1000) / 1000.0); p.add(e.getKey(), q); }
		o.add("on", a); o.add("pos", p); o.addProperty("scale", Math.round(scale * 100) / 100.0); o.addProperty("top", top); return o;
	}
	/** Uebernimmt ein HUD. Alles wird geprueft, Unbekanntes ignoriert; bei kaputten Daten bleibt das alte HUD. */
	public static void hudApply(JsonObject o) {
		java.util.Set<String> an = new java.util.HashSet<>(); Map<String, float[]> np = new HashMap<>();
		for (var e : o.getAsJsonArray("on")) an.add(e.getAsString());
		for (Def d : DEFS) {
			if (!d.cat().equals("HUD") || !o.getAsJsonObject("pos").has(d.id())) continue;
			var a = o.getAsJsonObject("pos").getAsJsonArray(d.id()); float x = a.get(0).getAsFloat(), y = a.get(1).getAsFloat(), z = a.get(2).getAsFloat();
			if (Float.isFinite(x) && Float.isFinite(y) && Float.isFinite(z)) np.put(d.id(), new float[] {Math.max(0f, Math.min(1f, x)), Math.max(0f, Math.min(1f, y)), Math.max(0.5f, Math.min(3f, z))});
		}
		float sc = o.get("scale").getAsFloat(); boolean t = o.get("top").getAsBoolean();
		for (Def d : DEFS) if (d.cat().equals("HUD")) on.put(d.id(), an.contains(d.id()));
		pos.clear(); pos.putAll(np); if (Float.isFinite(sc)) scale = Math.max(0.5f, Math.min(2f, sc)); top = t;
	}
	public static boolean anyHud() { for (Def d : DEFS) if (d.cat().equals("HUD") && isOn(d.id())) return true; return false; }

	public static void load() {
		if (loaded) return;
		loaded = true;
		try {
			Path f = file();
			if (Files.exists(f)) {
				JsonObject o = JsonParser.parseString(Files.readString(f)).getAsJsonObject();
				if (o.has("on")) for (var e : o.getAsJsonObject("on").entrySet()) on.put(e.getKey(), e.getValue().getAsBoolean());
				if (o.has("nums")) for (var e : o.getAsJsonObject("nums").entrySet()) nums.put(e.getKey(), e.getValue().getAsInt());
				if (o.has("strs")) for (var e : o.getAsJsonObject("strs").entrySet()) { String v = e.getValue().getAsString(); strs.put(e.getKey(), v.length() > 40 ? v.substring(0, 40) : v); }
				if (o.has("scale")) scale = Math.max(0.5f, Math.min(2f, o.get("scale").getAsFloat()));
				if (o.has("pos")) for (var e : o.getAsJsonObject("pos").entrySet()) { var a = e.getValue().getAsJsonArray(); pos.put(e.getKey(), new float[]{a.get(0).getAsFloat(), a.get(1).getAsFloat(), a.get(2).getAsFloat()}); }
				if (o.has("top")) top = o.get("top").getAsBoolean();
				if (o.has("menuLang")) menuLang = Math.max(0, Math.min(2, o.get("menuLang").getAsInt()));
				if (o.has("menu")) menu = o.get("menu").getAsBoolean();
				if (o.has("lyricsMode")) lyricsMode = Math.max(0, Math.min(LPOS.length - 1, o.get("lyricsMode").getAsInt()));
				if (o.has("lyricsOffset")) lyricsOffset = o.get("lyricsOffset").getAsInt();
				if (o.has("lyricsLife")) lyricsLife = Math.max(600, Math.min(4000, o.get("lyricsLife").getAsInt()));
				if (o.has("pickCols")) { var a = o.getAsJsonArray("pickCols"); for (int i = 0; i < pick.length && i < a.size(); i++) pick[i] = a.get(i).getAsInt() & 0xFFFFFF; }
				if (o.has("fogMode")) fogMode = Math.max(0, Math.min(2, o.get("fogMode").getAsInt()));
				if (o.has("fogCol")) fogCol = o.get("fogCol").getAsInt();
				if (o.has("fogDist")) fogDist = Math.max(0, Math.min(4, o.get("fogDist").getAsInt()));
				if (o.has("favs")) for (var e : o.getAsJsonArray("favs")) favs.add(e.getAsString());
				if (o.has("hbStyle")) hbStyle = Math.max(0, Math.min(2, o.get("hbStyle").getAsInt()));
				if (o.has("hbCol")) hbCol = o.get("hbCol").getAsInt();
				if (o.has("hbSel")) hbSel = o.get("hbSel").getAsInt();
				if (o.has("heartMode")) heartMode = Math.max(0, Math.min(2, o.get("heartMode").getAsInt()));
				if (o.has("heartCol")) heartCol = o.get("heartCol").getAsInt();
				if (o.has("lyricsMotion")) lyricsMotion = Math.max(0, Math.min(LMOTION.length - 1, o.get("lyricsMotion").getAsInt()));
				if (o.has("lyricsAlpha")) lyricsAlpha = Math.max(20, Math.min(100, o.get("lyricsAlpha").getAsInt()));
				if (o.has("lyricsSize")) lyricsSize = Math.max(50, Math.min(200, o.get("lyricsSize").getAsInt()));
				if (o.has("lyricsCard")) lyricsCard = o.get("lyricsCard").getAsBoolean();
				if (o.has("skyBeat")) skyBeat = Math.max(0, Math.min(2, o.get("skyBeat").getAsInt()));
				if (o.has("crossStyle")) crossStyle = Math.max(0, Math.min(Crosshair.STYLES.length - 1, o.get("crossStyle").getAsInt()));
				if (o.has("crossSize")) crossSize = Math.max(2, Math.min(20, o.get("crossSize").getAsInt()));
				if (o.has("crossThick")) crossThick = Math.max(1, Math.min(4, o.get("crossThick").getAsInt()));
				if (o.has("crossGap")) crossGap = Math.max(0, Math.min(12, o.get("crossGap").getAsInt()));
				if (o.has("crossCol")) crossCol = o.get("crossCol").getAsInt();
				if (o.has("crossOutline")) crossOutline = o.get("crossOutline").getAsBoolean();
				if (o.has("crossDyn")) crossDyn = o.get("crossDyn").getAsBoolean();
				if (o.has("wingSize")) wingSize = Math.max(40, Math.min(200, o.get("wingSize").getAsInt()));
				if (o.has("wingY")) wingY = Math.max(-25, Math.min(25, o.get("wingY").getAsInt()));
				if (o.has("heartStyle")) heartStyle = Math.max(0, Math.min(HEART_STYLE.length - 1, o.get("heartStyle").getAsInt()));
				if (o.has("heartAnim")) heartAnim = Math.max(0, Math.min(HEART_ANIM.length - 1, o.get("heartAnim").getAsInt()));
				if (o.has("heartScale")) heartScale = Math.max(50, Math.min(200, o.get("heartScale").getAsInt()));
				if (o.has("heartDx")) heartDx = Math.max(-60, Math.min(60, o.get("heartDx").getAsInt()));
				if (o.has("heartDy")) heartDy = Math.max(-60, Math.min(60, o.get("heartDy").getAsInt()));
				if (o.has("timerMode")) timerMode = Math.max(0, Math.min(1, o.get("timerMode").getAsInt()));
				if (o.has("timerCount")) timerCount = Math.max(10, Math.min(36000, o.get("timerCount").getAsInt()));
				if (o.has("timerTenths")) timerTenths = o.get("timerTenths").getAsBoolean();
				if (o.has("timerMs") && !Timer.running) Timer.acc = Math.max(0L, o.get("timerMs").getAsLong());
				if (o.has("armCol")) armCol = o.get("armCol").getAsInt();
				if (o.has("foodCol")) foodCol = o.get("foodCol").getAsInt();
				if (o.has("keys")) for (var e : o.getAsJsonObject("keys").entrySet()) keys.put(e.getKey(), e.getValue().getAsInt());
				if (o.has("cloudMode")) cloudMode = Math.max(0, Math.min(2, o.get("cloudMode").getAsInt()));
				if (o.has("cloudCol")) cloudCol = o.get("cloudCol").getAsInt();
				if (o.has("bgStyle")) bgStyle = Math.max(0, Math.min(1, o.get("bgStyle").getAsInt()));
				if (o.has("skySrc")) skySrc = Math.max(0, Math.min(2, o.get("skySrc").getAsInt()));
				if (o.has("skyCol")) skyCol = o.get("skyCol").getAsInt();
				if (o.has("skyStr")) skyStr = Math.max(10, Math.min(100, o.get("skyStr").getAsInt()));
				if (o.has("lyricsFont")) lyricsFont = Math.max(0, Math.min(LFONT.length - 1, o.get("lyricsFont").getAsInt()));
				if (o.has("lyricsFx")) lyricsFx = Math.max(0, Math.min(3, o.get("lyricsFx").getAsInt()));
				if (o.has("lyricsCur")) lyricsCur = o.get("lyricsCur").getAsInt();
				if (o.has("lyricsOld")) lyricsOld = o.get("lyricsOld").getAsInt();
				if (o.has("zoomHold")) zoomHold = o.get("zoomHold").getAsBoolean();
				if (o.has("lyricsReveal")) lyricsReveal = Math.max(0, Math.min(LREVEAL.length - 1, o.get("lyricsReveal").getAsInt()));
				if (o.has("skyboxId")) skyboxId = Math.max(0, o.get("skyboxId").getAsInt());
				if (o.has("perfProfile")) perfProfile = o.get("perfProfile").getAsInt();
				if (o.has("perfFromCfg")) perfFromCfg = o.get("perfFromCfg").getAsInt();
				if (o.has("cloudsAmount")) cloudsAmount = Math.max(10, Math.min(90, o.get("cloudsAmount").getAsInt()));
				if (o.has("cloudsSize")) cloudsSize = Math.max(40, Math.min(250, o.get("cloudsSize").getAsInt()));
				if (o.has("cloudsLength")) cloudsLength = Math.max(60, Math.min(400, o.get("cloudsLength").getAsInt()));
				if (o.has("lyricsSkyOnly")) lyricsSkyOnly = o.get("lyricsSkyOnly").getAsBoolean();
				if (o.has("zoomSens")) zoomSens = o.get("zoomSens").getAsBoolean();
				if (o.has("zoomLevel")) zoomLevel = Math.max(1.2f, Math.min(30f, o.get("zoomLevel").getAsFloat()));
				if (o.has("autoggMsg")) autoggMsg = Math.max(0, Math.min(GG_MSGS.length - 1, o.get("autoggMsg").getAsInt()));
				if (o.has("cfTheme")) cfTheme = Math.max(0, o.get("cfTheme").getAsInt());
				return;
			}
		} catch (Exception e) { CloudyClient.LOG.warn("cloudy-mods.json unlesbar", e); }
		// erster Start: Werte aus den Launcher-Einstellungen uebernehmen
		on.put("fps", CloudyClient.HUD_FPS); on.put("ping", CloudyClient.HUD_PING); on.put("coords", CloudyClient.HUD_COORDS); on.put("armor", CloudyClient.HUD_ARMOR);
		on.put("sprint", false); on.put("zoom", true);
		save();
	}

	public static void save() {
		try {
			JsonObject o = new JsonObject(), m = new JsonObject();
			for (var e : on.entrySet()) m.addProperty(e.getKey(), e.getValue());
			JsonObject pp = new JsonObject();
			for (var e : pos.entrySet()) { var a = new com.google.gson.JsonArray(); for (float v : e.getValue()) a.add(v); pp.add(e.getKey(), a); }
			o.add("pos", pp);
			o.add("on", m); o.addProperty("scale", scale); o.addProperty("top", top); o.addProperty("menu", menu); o.addProperty("lyricsMode", lyricsMode); o.addProperty("lyricsOffset", lyricsOffset); { var pa = new com.google.gson.JsonArray(); for (int v : pick) pa.add(v); o.add("pickCols", pa); } o.addProperty("bgStyle", bgStyle); { var ko = new com.google.gson.JsonObject(); for (var e : keys.entrySet()) ko.addProperty(e.getKey(), e.getValue()); o.add("keys", ko); } o.addProperty("hbStyle", hbStyle); o.addProperty("hbCol", hbCol); o.addProperty("hbSel", hbSel); o.addProperty("heartMode", heartMode); o.addProperty("heartCol", heartCol); o.addProperty("lyricsMotion", lyricsMotion); o.addProperty("lyricsAlpha", lyricsAlpha); o.addProperty("lyricsSize", lyricsSize); o.addProperty("lyricsCard", lyricsCard); o.addProperty("skyBeat", skyBeat); o.addProperty("armCol", armCol); o.addProperty("wingSize", wingSize); o.addProperty("crossStyle", crossStyle); o.addProperty("crossSize", crossSize); o.addProperty("crossThick", crossThick); o.addProperty("crossGap", crossGap); o.addProperty("crossCol", crossCol); o.addProperty("crossOutline", crossOutline); o.addProperty("crossDyn", crossDyn); o.addProperty("wingY", wingY); o.addProperty("heartStyle", heartStyle); o.addProperty("heartAnim", heartAnim); o.addProperty("heartScale", heartScale); o.addProperty("heartDx", heartDx); o.addProperty("heartDy", heartDy); o.addProperty("timerMode", timerMode); o.addProperty("timerCount", timerCount); o.addProperty("timerTenths", timerTenths); o.addProperty("timerMs", Timer.elapsed()); o.addProperty("foodCol", foodCol); o.addProperty("fogMode", fogMode); o.addProperty("fogCol", fogCol); o.addProperty("fogDist", fogDist); { var fa = new com.google.gson.JsonArray(); for (String s : favs) fa.add(s); o.add("favs", fa); } o.addProperty("cloudMode", cloudMode); o.addProperty("cloudCol", cloudCol); o.addProperty("skySrc", skySrc); o.addProperty("skyCol", skyCol); o.addProperty("skyStr", skyStr); o.addProperty("lyricsLife", lyricsLife); o.addProperty("lyricsFont", lyricsFont); o.addProperty("lyricsFx", lyricsFx); o.addProperty("lyricsCur", lyricsCur); o.addProperty("lyricsOld", lyricsOld);
			o.addProperty("lyricsReveal", lyricsReveal); o.addProperty("menuLang", menuLang); o.addProperty("skyboxId", skyboxId); o.addProperty("perfProfile", perfProfile); o.addProperty("perfFromCfg", perfFromCfg); o.addProperty("cloudsAmount", cloudsAmount); o.addProperty("cloudsSize", cloudsSize); o.addProperty("cloudsLength", cloudsLength); o.addProperty("lyricsSkyOnly", lyricsSkyOnly); o.addProperty("zoomHold", zoomHold); o.addProperty("zoomSens", zoomSens); o.addProperty("zoomLevel", zoomLevel); o.addProperty("autoggMsg", autoggMsg); o.addProperty("cfTheme", cfTheme);
			{ JsonObject a = new JsonObject(), b = new JsonObject(); nums.forEach(a::addProperty); strs.forEach(b::addProperty); o.add("nums", a); o.add("strs", b); }
			Files.createDirectories(file().getParent());
			Files.writeString(file(), o.toString());
		} catch (Exception e) { CloudyClient.LOG.warn("cloudy-mods.json konnte nicht gespeichert werden", e); }
	}
}
