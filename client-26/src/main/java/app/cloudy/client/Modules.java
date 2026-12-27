package app.cloudy.client;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Abilities;
import net.minecraft.world.inventory.ContainerInput;
import net.minecraft.world.item.Items;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;

/** Wurst × Meteor: Module im Meteor-Stil (ClickGUI, Anzeigeliste), Funktionen im Wurst-Stil. */
public final class Modules {
	public static final List<Module> all = new ArrayList<>();

	public static void init() {
		all.add(new KillAura());
		all.add(new Fly());
		all.add(new Speed());
		all.add(new Sprint());
		all.add(new Fullbright());
		all.add(new AutoTotem());
		all.add(new Jesus());
		all.add(new Glide());
		all.add(new Scaffold());
		all.add(new AntiAfk());
		all.add(new Esp());
		all.add(new Aimbot());
		all.add(new AutoClicker());
		all.add(new Spider());
		all.add(new AirJump());
		all.add(new HighJump());
		all.add(new AutoWalk());
		all.add(new AutoSneak());
		all.add(new AutoEat());
		all.add(new NoFall());
		all.add(new Step());
		all.add(new AutoRespawn());
		all.add(new AutoTool());
		all.add(new AutoJump());
		all.add(new SafeWalk());
		all.add(new AntiKnockback());
		all.add(new AutoFish());
		all.add(new AutoMine());
		all.add(new FastLadder());
		all.add(new AntiBlind());
		all.add(new BoatFly());
		all.add(new ElytraBoost());
		all.add(new AutoRefill());
		all.add(new Parkour());
		all.add(new BunnyHop());
		all.add(new AutoLog());
		all.add(new LongJump());
		all.add(new AutoBow());
		all.add(new AntiVoid());
		all.add(new ChestStealer());
		all.add(new Dolphin());
	}

	static class KillAura extends Module {
		KillAura() { super("KillAura", "Combat", "Greift Wesen in Reichweite automatisch an"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null || mc.level == null) return;
			if (mc.player.getAttackStrengthScale(0.5f) < 1.0f) return;
			Entity best = null; double bestD = 4.2;
			for (Entity e : mc.level.entitiesForRendering()) {
				if (!(e instanceof LivingEntity le) || e == mc.player || !le.isAlive() || e instanceof ArmorStand) continue;
				double d = mc.player.distanceTo(e);
				if (d < bestD) { bestD = d; best = e; }
			}
			if (best != null) {
				mc.gameMode.attack(mc.player, best);
				app.cloudy.client.compat.Mc.swing(mc.player, InteractionHand.MAIN_HAND);
			}
		}
	}

	static class Fly extends Module {
		Fly() { super("Fly", "Movement", "Fliegen wie im Kreativmodus"); }
		@Override public void tick() {
			if (mc.player == null) return;
			Abilities a = mc.player.getAbilities();
			a.mayfly = true; a.flying = true; a.setFlyingSpeed(0.08f);
		}
		@Override public void onDisable() {
			if (mc.player == null) return;
			Abilities a = mc.player.getAbilities();
			a.flying = false; a.setFlyingSpeed(0.05f);
			a.mayfly = mc.player.isCreative() || mc.player.isSpectator();
		}
	}

	static class Speed extends Module {
		Speed() { super("Speed", "Movement", "Schneller laufen"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.input == null) return;
			float f = mc.player.input.getMoveVector().y, s = mc.player.input.getMoveVector().x;
			if (f == 0 && s == 0) return;
			double yaw = Math.toRadians(mc.player.getYRot());
			double dx = -Math.sin(yaw) * f + Math.cos(yaw) * s, dz = Math.cos(yaw) * f + Math.sin(yaw) * s;
			double len = Math.sqrt(dx * dx + dz * dz);
			double sp = 0.32;
			mc.player.setDeltaMovement(dx / len * sp, mc.player.getDeltaMovement().y, dz / len * sp);
		}
	}

	static class Sprint extends Module {
		Sprint() { super("Sprint", "Movement", "Rennt immer, wenn du vorwärts gehst"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.input == null) return;
			if (mc.player.input.getMoveVector().y > 0 && !mc.player.horizontalCollision && !mc.player.isShiftKeyDown())
				mc.player.setSprinting(true);
		}
	}

	static class Fullbright extends Module {
		Fullbright() { super("Fullbright", "Render", "Alles hell, auch in Höhlen"); }
		@Override public void tick() {
			if (mc.player == null) return;
			MobEffectInstance cur = mc.player.getEffect(MobEffects.NIGHT_VISION);
			if (cur == null || cur.getDuration() < 220)
				mc.player.addEffect(new MobEffectInstance(MobEffects.NIGHT_VISION, 400, 0, false, false));
		}
		@Override public void onDisable() {
			if (mc.player != null) mc.player.removeEffect(MobEffects.NIGHT_VISION);
		}
	}

	static class AutoTotem extends Module {
		private int cd;
		AutoTotem() { super("AutoTotem", "Combat", "Legt automatisch ein Totem in die zweite Hand"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null || mc.gui.screen() != null) return;
			if (cd > 0) { cd--; return; }
			if (mc.player.getOffhandItem().is(Items.TOTEM_OF_UNDYING)) return;
			var inv = mc.player.getInventory();
			for (int i = 0; i < 36; i++) {
				if (!inv.getItem(i).is(Items.TOTEM_OF_UNDYING)) continue;
				int slot = i < 9 ? 36 + i : i;
				mc.gameMode.handleContainerInput(mc.player.inventoryMenu.containerId, slot, 40, ContainerInput.SWAP, mc.player);
				cd = 6;
				return;
			}
		}
	}

	static class Jesus extends Module {
		Jesus() { super("Jesus", "Movement", "Auf Wasser laufen (Sneaken zum Sinken)"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.isShiftKeyDown()) return;
			if (mc.player.isInWater()) { Vec3 v = mc.player.getDeltaMovement(); mc.player.setDeltaMovement(v.x, 0.12, v.z); }
		}
	}

	static class Glide extends Module {
		Glide() { super("Glide", "Movement", "Langsam fallen statt abstuerzen"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.onGround() || mc.player.getAbilities().flying) return;
			Vec3 v = mc.player.getDeltaMovement();
			if (v.y < -0.1) mc.player.setDeltaMovement(v.x, -0.1, v.z);
		}
	}

	static class Scaffold extends Module {
		private int cd;
		Scaffold() { super("Scaffold", "Movement", "Setzt Bloecke unter deine Fuesse (Block in der Hand)"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null || mc.gameMode == null || mc.gui.screen() != null) return;
			if (cd > 0) { cd--; return; }
			if (!(mc.player.getMainHandItem().getItem() instanceof net.minecraft.world.item.BlockItem)) return;
			BlockPos target = mc.player.blockPosition().below();
			if (!mc.level.getBlockState(target).isAir()) return;
			for (Direction d : new Direction[] {Direction.DOWN, Direction.NORTH, Direction.SOUTH, Direction.EAST, Direction.WEST}) {
				BlockPos nb = target.relative(d);
				if (mc.level.getBlockState(nb).isAir()) continue;
				Direction face = d.getOpposite();
				Vec3 hit = Vec3.atCenterOf(nb).add(face.getStepX() * 0.5, face.getStepY() * 0.5, face.getStepZ() * 0.5);
				mc.gameMode.useItemOn(mc.player, InteractionHand.MAIN_HAND, new BlockHitResult(hit, face, nb, false));
				app.cloudy.client.compat.Mc.swing(mc.player, InteractionHand.MAIN_HAND);
				cd = 2;
				return;
			}
		}
	}

	static class AntiAfk extends Module {
		private int t;
		AntiAfk() { super("AntiAFK", "Movement", "Dreht sich und springt ab und zu, damit du nicht als AFK giltst"); }
		@Override public void tick() {
			if (mc.player == null) return;
			t++;
			if (t % 200 == 0) mc.player.setYRot(mc.player.getYRot() + 25f);
			if (t % 600 == 0 && mc.player.onGround()) mc.player.jumpFromGround();
		}
	}

	static class Esp extends Module {
		Esp() { super("ESP", "Render", "Laesst Spieler und Wesen durch Waende leuchten"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null) return;
			for (Entity e : mc.level.entitiesForRendering()) if (e instanceof LivingEntity && e != mc.player && !(e instanceof ArmorStand)) e.setGlowingTag(true);
		}
		@Override public void onDisable() {
			if (mc.level == null) return;
			for (Entity e : mc.level.entitiesForRendering()) if (e instanceof LivingEntity && e != mc.player) e.setGlowingTag(false);
		}
	}

	static class Aimbot extends Module {
		Aimbot() { super("Aimbot", "Combat", "Dreht den Blick weich auf das naechste Wesen in Reichweite"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null || mc.gui.screen() != null) return;
			Entity best = null; double bestD = 5.5;
			for (Entity e : mc.level.entitiesForRendering()) {
				if (!(e instanceof LivingEntity le) || e == mc.player || !le.isAlive() || e instanceof ArmorStand) continue;
				double d = mc.player.distanceTo(e);
				if (d < bestD) { bestD = d; best = e; }
			}
			if (best == null) return;
			Vec3 t = best.position().add(0, best.getBbHeight() * 0.6, 0), p = mc.player.getEyePosition(), dv = t.subtract(p);
			float yaw = (float) Math.toDegrees(Math.atan2(dv.z, dv.x)) - 90f, pitch = (float) -Math.toDegrees(Math.atan2(dv.y, Math.sqrt(dv.x * dv.x + dv.z * dv.z)));
			float dy = net.minecraft.util.Mth.wrapDegrees(yaw - mc.player.getYRot()), dp = pitch - mc.player.getXRot();
			mc.player.setYRot(mc.player.getYRot() + dy * 0.35f);
			mc.player.setXRot(Math.clamp(mc.player.getXRot() + dp * 0.35f, -90f, 90f));
		}
	}

	static class AutoClicker extends Module {
		AutoClicker() { super("AutoClicker", "Combat", "Greift automatisch an, was du anvisierst (nach vollem Cooldown)"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null || mc.gui.screen() != null) return;
			if (mc.player.getAttackStrengthScale(0.5f) < 1.0f) return;
			if (mc.hitResult instanceof net.minecraft.world.phys.EntityHitResult hit && hit.getEntity() instanceof LivingEntity le && le.isAlive()) {
				mc.gameMode.attack(mc.player, hit.getEntity());
				app.cloudy.client.compat.Mc.swing(mc.player, InteractionHand.MAIN_HAND);
			}
		}
	}

	static class Spider extends Module {
		Spider() { super("Spider", "Movement", "Klettert an Waenden hoch, wenn du dagegen laeufst"); }
		@Override public void tick() {
			if (mc.player == null || !mc.player.horizontalCollision || mc.player.isShiftKeyDown()) return;
			Vec3 v = mc.player.getDeltaMovement();
			mc.player.setDeltaMovement(v.x, 0.2, v.z);
		}
	}

	static class AirJump extends Module {
		private boolean was;
		AirJump() { super("AirJump", "Movement", "Springen in der Luft (Leertaste neu druecken)"); }
		@Override public void tick() {
			if (mc.player == null || mc.gui.screen() != null) return;
			boolean d = mc.options.keyJump.isDown();
			if (d && !was && !mc.player.onGround() && !mc.player.isInWater()) mc.player.jumpFromGround();
			was = d;
		}
	}

	static class HighJump extends Module {
		private boolean was;
		HighJump() { super("HighJump", "Movement", "Spruenge werden viel hoeher"); }
		@Override public void tick() {
			if (mc.player == null) return;
			boolean d = mc.options.keyJump.isDown();
			if (d && !was && mc.player.onGround()) { Vec3 v = mc.player.getDeltaMovement(); mc.player.setDeltaMovement(v.x, 0.85, v.z); }
			was = d;
		}
	}

	static class AutoWalk extends Module {
		AutoWalk() { super("AutoWalk", "Movement", "Laeuft von selbst vorwaerts"); }
		@Override public void tick() { if (mc.player != null && mc.gui.screen() == null) mc.options.keyUp.setDown(true); }
		@Override public void onDisable() { mc.options.keyUp.setDown(false); }
	}

	static class AutoSneak extends Module {
		AutoSneak() { super("AutoSneak", "Movement", "Haelt Schleichen dauerhaft gedrueckt"); }
		@Override public void tick() { if (mc.player != null && mc.gui.screen() == null) mc.options.keyShift.setDown(true); }
		@Override public void onDisable() { mc.options.keyShift.setDown(false); }
	}

	// ---------- Neue Module (0.9.139) ----------

	static class AutoEat extends Module {
		private boolean eating; private int prev = -1;
		AutoEat() { super("AutoEat", "Player", "Isst automatisch Essen aus der Hotbar, wenn du Hunger hast"); }
		@Override public void tick() {
			if (mc.player == null || mc.gui.screen() != null) { stop(); return; }
			var inv = mc.player.getInventory();
			if (mc.player.getFoodData().getFoodLevel() >= 16) { stop(); return; }
			if (!eating) {
				for (int i = 0; i < 9; i++) {
					if (inv.getItem(i).get(net.minecraft.core.component.DataComponents.FOOD) == null) continue;
					prev = inv.getSelectedSlot(); inv.setSelectedSlot(i); eating = true; break;
				}
			}
			if (eating) {
				if (inv.getItem(inv.getSelectedSlot()).get(net.minecraft.core.component.DataComponents.FOOD) == null) { stop(); return; }
				mc.options.keyUse.setDown(true);
			}
		}
		private void stop() {
			if (!eating) return;
			eating = false; mc.options.keyUse.setDown(false);
			if (mc.player != null && prev >= 0 && prev < 9) mc.player.getInventory().setSelectedSlot(prev);
			prev = -1;
		}
		@Override public void onDisable() { stop(); }
	}

	static class NoFall extends Module {
		NoFall() { super("NoFall", "Player", "Kein Fallschaden (meldet dem Server Bodenkontakt)"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.connection == null || mc.player.isCreative()) return;
			if (mc.player.fallDistance > 2.5f && mc.player.getDeltaMovement().y < -0.3)
				mc.player.connection.send(new net.minecraft.network.protocol.game.ServerboundMovePlayerPacket.StatusOnly(true, mc.player.horizontalCollision));
		}
	}

	static class Step extends Module {
		Step() { super("Step", "Movement", "Steigt ganze Bloecke hoch ohne zu springen"); }
		private void h(double v) {
			if (mc.player == null) return;
			var a = mc.player.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.STEP_HEIGHT);
			if (a != null && a.getBaseValue() != v) a.setBaseValue(v);
		}
		@Override public void tick() { h(mc.player != null && mc.player.isShiftKeyDown() ? 0.6 : 1.0); }
		@Override public void onDisable() { h(0.6); }
	}

	static class AutoRespawn extends Module {
		AutoRespawn() { super("AutoRespawn", "Player", "Steht nach dem Tod sofort wieder auf"); }
		@Override public void tick() {
			if (mc.player != null && mc.gui.screen() instanceof net.minecraft.client.gui.screens.DeathScreen) { mc.player.respawn(); mc.gui.setScreen(null); }
		}
	}

	static class AutoTool extends Module {
		AutoTool() { super("AutoTool", "Player", "Nimmt beim Abbauen das schnellste Werkzeug aus der Hotbar"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null || mc.gui.screen() != null || !mc.options.keyAttack.isDown()) return;
			if (!(mc.hitResult instanceof BlockHitResult bh) || bh.getType() != net.minecraft.world.phys.HitResult.Type.BLOCK) return;
			var st = mc.level.getBlockState(bh.getBlockPos());
			var inv = mc.player.getInventory();
			int best = inv.getSelectedSlot(); float bs = inv.getItem(best).getDestroySpeed(st);
			for (int i = 0; i < 9; i++) { float f = inv.getItem(i).getDestroySpeed(st); if (f > bs + 0.01f) { bs = f; best = i; } }
			inv.setSelectedSlot(best);
		}
	}

	static class AutoJump extends Module {
		AutoJump() { super("AutoJump", "Movement", "Springt automatisch, wenn du gegen eine Stufe laeufst"); }
		@Override public void tick() {
			if (mc.player != null && mc.player.onGround() && mc.player.horizontalCollision && !mc.player.isShiftKeyDown() && mc.player.input != null && mc.player.input.getMoveVector().y > 0) mc.player.jumpFromGround();
		}
	}

	static class SafeWalk extends Module {
		private boolean held;
		SafeWalk() { super("SafeWalk", "Movement", "Schleicht automatisch an Kanten, damit du nicht runterfaellst"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null || mc.gui.screen() != null) { rel(); return; }
			Vec3 v = mc.player.getDeltaMovement(), p = mc.player.position();
			boolean edge = mc.player.onGround() && mc.level.getBlockState(BlockPos.containing(p.x + v.x * 4, p.y - 0.6, p.z + v.z * 4)).isAir() && mc.level.getBlockState(BlockPos.containing(p.x + v.x * 4, p.y - 1.6, p.z + v.z * 4)).isAir();
			if (edge) { mc.options.keyShift.setDown(true); held = true; } else rel();
		}
		private void rel() { if (held) { mc.options.keyShift.setDown(false); held = false; } }
		@Override public void onDisable() { rel(); }
	}

	static class AntiKnockback extends Module {
		AntiKnockback() { super("AntiKnockback", "Combat", "Verringert den Rueckstoss, wenn du getroffen wirst"); }
		@Override public void tick() {
			if (mc.player == null) return;
			if (mc.player.hurtTime == mc.player.hurtDuration - 1 && mc.player.hurtDuration > 0) { Vec3 v = mc.player.getDeltaMovement(); mc.player.setDeltaMovement(v.x * 0.15, Math.min(v.y, 0.1), v.z * 0.15); }
		}
	}

	static class AutoFish extends Module {
		private int wait, recast; private double lastY = Double.NaN;
		AutoFish() { super("AutoFish", "Player", "Zieht die Angel ein, wenn etwas anbeisst, und wirft neu aus"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null || mc.gui.screen() != null) return;
			if (!mc.player.getMainHandItem().is(Items.FISHING_ROD)) return;
			if (recast > 0) { if (--recast == 0) mc.gameMode.useItem(mc.player, InteractionHand.MAIN_HAND); return; }
			var hook = mc.player.fishing;
			if (hook == null) { lastY = Double.NaN; wait = 0; return; }
			if (!hook.isInWater()) { lastY = hook.getY(); wait = 0; return; }
			wait++;
			double y = hook.getY();
			if (wait > 30 && !Double.isNaN(lastY) && lastY - y > 0.12) {
				mc.gameMode.useItem(mc.player, InteractionHand.MAIN_HAND);
				app.cloudy.client.compat.Mc.swing(mc.player, InteractionHand.MAIN_HAND);
				recast = 15; wait = 0; lastY = Double.NaN; return;
			}
			lastY = y;
		}
	}

	static class AutoMine extends Module {
		private boolean held;
		AutoMine() { super("AutoMine", "World", "Baut den anvisierten Block automatisch ab"); }
		@Override public void tick() {
			boolean on = mc.player != null && mc.gui.screen() == null && mc.hitResult != null && mc.hitResult.getType() == net.minecraft.world.phys.HitResult.Type.BLOCK;
			if (on) { mc.options.keyAttack.setDown(true); held = true; } else if (held) { mc.options.keyAttack.setDown(false); held = false; }
		}
		@Override public void onDisable() { if (held) mc.options.keyAttack.setDown(false); held = false; }
	}

	static class FastLadder extends Module {
		FastLadder() { super("FastLadder", "Movement", "Klettert Leitern und Ranken schneller hoch"); }
		@Override public void tick() {
			if (mc.player == null || !mc.player.onClimbable() || mc.player.isShiftKeyDown()) return;
			if (mc.player.horizontalCollision || mc.options.keyJump.isDown()) { Vec3 v = mc.player.getDeltaMovement(); mc.player.setDeltaMovement(v.x, 0.28, v.z); }
		}
	}

	static class AntiBlind extends Module {
		AntiBlind() { super("AntiBlind", "Render", "Entfernt Blindheit, Dunkelheit und Uebelkeit"); }
		@Override public void tick() {
			if (mc.player == null) return;
			if (mc.player.hasEffect(MobEffects.BLINDNESS)) mc.player.removeEffect(MobEffects.BLINDNESS);
			if (mc.player.hasEffect(MobEffects.DARKNESS)) mc.player.removeEffect(MobEffects.DARKNESS);
			if (mc.player.hasEffect(MobEffects.NAUSEA)) mc.player.removeEffect(MobEffects.NAUSEA);
		}
	}

	static class BoatFly extends Module {
		BoatFly() { super("BoatFly", "Movement", "Boot fliegt mit Leertaste hoch"); }
		@Override public void tick() {
			if (mc.player == null) return;
			Entity veh = mc.player.getVehicle();
			if (veh == null || !(veh instanceof net.minecraft.world.entity.vehicle.boat.AbstractBoat)) return;
			Vec3 v = veh.getDeltaMovement();
			veh.setDeltaMovement(v.x, mc.options.keyJump.isDown() ? 0.3 : Math.max(v.y, -0.05), v.z);
		}
	}

	static class ElytraBoost extends Module {
		ElytraBoost() { super("ElytraBoost", "Movement", "Beschleunigt beim Elytra-Gleiten in Blickrichtung (W halten)"); }
		@Override public void tick() {
			if (mc.player == null || !mc.player.isFallFlying() || !mc.options.keyUp.isDown()) return;
			Vec3 look = mc.player.getLookAngle(), v = mc.player.getDeltaMovement();
			if (v.length() < 1.6) mc.player.setDeltaMovement(v.add(look.scale(0.05)));
		}
	}

	static class AutoRefill extends Module {
		private final net.minecraft.world.item.Item[] last = new net.minecraft.world.item.Item[9]; private int cd;
		AutoRefill() { super("AutoRefill", "Player", "Fuellt leere Hotbar-Plaetze mit dem gleichen Item aus dem Inventar auf"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null || mc.gui.screen() != null) return;
			if (cd > 0) { cd--; return; }
			var inv = mc.player.getInventory();
			for (int h = 0; h < 9; h++) {
				var st = inv.getItem(h);
				if (!st.isEmpty()) { last[h] = st.getItem(); continue; }
				if (last[h] == null) continue;
				for (int i = 9; i < 36; i++) {
					if (!inv.getItem(i).is(last[h])) continue;
					mc.gameMode.handleContainerInput(mc.player.inventoryMenu.containerId, i, h, ContainerInput.SWAP, mc.player);
					cd = 4; return;
				}
				last[h] = null;
			}
		}
	}

	static class Parkour extends Module {
		Parkour() { super("Parkour", "Movement", "Springt automatisch an Blockkanten ab"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null || !mc.player.onGround() || mc.player.isShiftKeyDown()) return;
			Vec3 v = mc.player.getDeltaMovement(), p = mc.player.position();
			if (v.horizontalDistanceSqr() < 0.002) return;
			if (mc.level.getBlockState(BlockPos.containing(p.x + v.x * 2, p.y - 0.5, p.z + v.z * 2)).isAir()) mc.player.jumpFromGround();
		}
	}

	static class BunnyHop extends Module {
		BunnyHop() { super("BunnyHop", "Movement", "Huepft beim Laufen automatisch"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.input == null || !mc.player.onGround() || mc.player.isShiftKeyDown() || mc.player.isInWater()) return;
			if (mc.player.input.getMoveVector().y != 0 || mc.player.input.getMoveVector().x != 0) mc.player.jumpFromGround();
		}
	}

	static class AutoLog extends Module {
		AutoLog() { super("AutoLog", "Combat", "Trennt die Verbindung, wenn deine Leben unter 3 Herzen fallen"); }
		@Override public void tick() {
			if (mc.player == null || mc.player.connection == null || mc.player.isCreative() || !mc.player.isAlive()) return;
			if (mc.player.getHealth() <= 6f) {
				set(false);
				mc.player.connection.getConnection().disconnect(net.minecraft.network.chat.Component.literal("[Cloudy] AutoLog: wenig Leben (" + Math.round(mc.player.getHealth()) + " HP)"));
			}
		}
	}

	static class LongJump extends Module {
		private boolean was;
		LongJump() { super("LongJump", "Movement", "Weitere Spruenge beim Rennen"); }
		@Override public void tick() {
			if (mc.player == null) return;
			boolean d = mc.options.keyJump.isDown();
			if (d && !was && mc.player.onGround() && mc.player.isSprinting()) {
				double yaw = Math.toRadians(mc.player.getYRot());
				Vec3 v = mc.player.getDeltaMovement();
				mc.player.setDeltaMovement(-Math.sin(yaw) * 0.75, Math.max(v.y, 0.42), Math.cos(yaw) * 0.75);
			}
			was = d;
		}
	}

	static class AutoBow extends Module {
		AutoBow() { super("AutoBow", "Combat", "Laesst den Bogen automatisch los, sobald er voll gespannt ist"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null || !mc.player.isUsingItem()) return;
			if (mc.player.getUseItem().is(Items.BOW) && mc.player.getTicksUsingItem() >= 20) mc.gameMode.releaseUsingItem(mc.player);
		}
	}

	static class AntiVoid extends Module {
		AntiVoid() { super("AntiVoid", "Movement", "Wirft dich nach oben, wenn du ins Void faellst"); }
		@Override public void tick() {
			if (mc.player == null || mc.level == null) return;
			if (mc.player.getY() < mc.level.getMinY() + 1 && mc.player.getDeltaMovement().y < 0) { Vec3 v = mc.player.getDeltaMovement(); mc.player.setDeltaMovement(v.x, 1.2, v.z); mc.player.fallDistance = 0; }
		}
	}

	static class ChestStealer extends Module {
		private int cd, idx;
		ChestStealer() { super("ChestStealer", "World", "Raeumt geoeffnete Truhen automatisch in dein Inventar"); }
		@Override public void tick() {
			if (mc.player == null || mc.gameMode == null) return;
			if (!(mc.gui.screen() instanceof net.minecraft.client.gui.screens.inventory.ContainerScreen gs)) { idx = 0; return; }
			if (cd > 0) { cd--; return; }
			var h = gs.getMenu(); int n = h.getRowCount() * 9;
			while (idx < n) {
				int i = idx++;
				if (h.getSlot(i).hasItem()) { mc.gameMode.handleContainerInput(h.containerId, i, 0, ContainerInput.QUICK_MOVE, mc.player); cd = 2; return; }
			}
		}
	}

	static class Dolphin extends Module {
		Dolphin() { super("Dolphin", "Movement", "Schwimmt automatisch oben und schneller im Wasser"); }
		@Override public void tick() {
			if (mc.player == null || !mc.player.isInWater() || mc.player.isShiftKeyDown() || mc.player.isSwimming()) return;
			Vec3 v = mc.player.getDeltaMovement(); mc.player.setDeltaMovement(v.x * 1.04, Math.max(v.y, 0.04), v.z * 1.04);
		}
	}
}
