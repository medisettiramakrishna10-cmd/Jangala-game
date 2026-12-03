import * as THREE from 'three';
import { audioManager } from '../audio/AudioManager';
import { teluguVoice } from '../audio/TeluguDialogue';
import { COMEDY_DIALOGUES, TeluguLine } from '../npc/DialogueSystem';
import { MissionProgressHUD, useGameStore } from '../store/GameStore';
import { getMissionDef } from './MissionDefinitions';

interface MissionStep {
  label: string;
  target: { x: number; z: number };
  triggerRadius: number;
  requiresInteract?: boolean;
  requiresVehicleType?: 'motorcycle' | 'auto';
  requiresMiniGame?: 'cricket' | 'dance';
  onEnterDialogue?: TeluguLine;
}

export interface MissionRuntimeContext {
  playerPos: THREE.Vector3;
  activeVehicleType: string | null;
  triggerPickupAnim: () => void;
  triggerDanceAnim: () => void;
  triggerComedyZoom: (sec?: number) => void;
  setFireworks: (active: boolean) => void;
  setAllNPCsCheering: (cheering: boolean) => void;
  unlockMotorcycle: () => void;
}

/**
 * Full runtime mission engine driving all 10 playable village missions,
 * timers, checkpoints, interactive deliveries, mini-games, and celebrations.
 */
export class MissionManager {
  private activeMissionId: number | null = null;
  private steps: MissionStep[] = [];
  private stepIdx = 0;
  private timer: number | null = null;
  private miniGameLaunched = false;

  public startMission(missionId: number): void {
    const def = getMissionDef(missionId);
    this.activeMissionId = missionId;
    this.stepIdx = 0;
    this.timer = null;
    this.miniGameLaunched = false;
    this.steps = this.buildStepsForMission(missionId);

    // Set timed challenges
    if (missionId === 4) this.timer = 75;
    if (missionId === 9) this.timer = 95;

    // Play opening Telugu comedy dialogue for the mission
    const introMap: Record<number, TeluguLine | undefined> = {
      1: COMEDY_DIALOGUES.grand_entry[0],
      2: COMEDY_DIALOGUES.tea_master[0],
      3: COMEDY_DIALOGUES.missing_bike[0],
      4: COMEDY_DIALOGUES.biryani_start[0],
      5: COMEDY_DIALOGUES.cricket_start[0],
      6: COMEDY_DIALOGUES.auto_adventure[0],
      7: COMEDY_DIALOGUES.market_madness[0],
      8: COMEDY_DIALOGUES.festival_dance[0],
      9: COMEDY_DIALOGUES.village_race[0],
      10: COMEDY_DIALOGUES.finale_legend[0],
    };
    const intro = introMap[missionId];
    if (intro) {
      this.emitDialogue(intro);
    }

    this.syncHUD(def.title, def.teluguTitle);
  }

  public stopMission(): void {
    this.activeMissionId = null;
    this.steps = [];
    this.timer = null;
    useGameStore.getState().setActiveMission(null);
  }

  public getCurrentTarget(): { x: number; z: number } | null {
    if (this.activeMissionId === null || this.stepIdx >= this.steps.length) return null;
    return this.steps[this.stepIdx].target;
  }

  private buildStepsForMission(id: number): MissionStep[] {
    switch (id) {
      case 1:
        return [
          {
            label: 'Walk to Ramu Tea Stall and press E to greet Ramu',
            target: { x: 9.2, z: 44 },
            triggerRadius: 5.5,
            requiresInteract: true,
            onEnterDialogue: COMEDY_DIALOGUES.grand_entry[1],
          },
        ];
      case 2:
        return [
          {
            label: 'Pick up 3 hot teas from Ramu Tea Stall (Press E)',
            target: { x: 9.2, z: 44 },
            triggerRadius: 5.5,
            requiresInteract: true,
          },
          {
            label: 'Deliver hot tea to Village Elder at Banyan Tree (1/3)',
            target: { x: -19, z: -4 },
            triggerRadius: 5.5,
            requiresInteract: true,
            onEnterDialogue: COMEDY_DIALOGUES.tea_delivery_reactions[0],
          },
          {
            label: 'Deliver hot tea to Auto Srinu at Auto Stand (2/3)',
            target: { x: 11.2, z: 32 },
            triggerRadius: 5.5,
            requiresInteract: true,
            onEnterDialogue: COMEDY_DIALOGUES.tea_delivery_reactions[1],
          },
          {
            label: 'Deliver hot tea to Barber Raju at Raja Saloon (3/3)',
            target: { x: -9.8, z: -16 },
            triggerRadius: 5.5,
            requiresInteract: true,
            onEnterDialogue: COMEDY_DIALOGUES.tea_delivery_reactions[2],
          },
        ];
      case 3:
        return [
          {
            label: 'Ask around near the Village Market for Jangala’s motorcycle',
            target: { x: 24, z: -34 },
            triggerRadius: 5.2,
            requiresInteract: false,
            onEnterDialogue: COMEDY_DIALOGUES.bike_found[0],
          },
        ];
      case 4:
        return [
          {
            label: 'Collect hot Dum Biryani parcel at Nawab Biryani Hotel (Press E)',
            target: { x: 9.6, z: 14 },
            triggerRadius: 5.8,
            requiresInteract: true,
          },
          {
            label: 'Deliver hot Biryani to Sri Ramalayam Temple before timer ends!',
            target: { x: 0, z: -56 },
            triggerRadius: 6.5,
            requiresInteract: false,
          },
        ];
      case 5:
        return [
          {
            label: 'Go to the Village Cricket Ground and talk to Captain Ravi (Press E)',
            target: { x: 54, z: 42 },
            triggerRadius: 6.5,
            requiresInteract: true,
            requiresMiniGame: 'cricket',
          },
        ];
      case 6:
        return [
          {
            label: 'Board Srinu’s Auto-Rickshaw at the Auto Stand (Press F)',
            target: { x: 9.5, z: 29 },
            triggerRadius: 6.0,
            requiresVehicleType: 'auto',
          },
          {
            label: 'Pick up passenger at Village Bus Stop',
            target: { x: -8.5, z: 36 },
            triggerRadius: 6.5,
            requiresVehicleType: 'auto',
          },
          {
            label: 'Drop passenger at Sri Ramalayam Temple',
            target: { x: 0, z: -52 },
            triggerRadius: 7.5,
            requiresVehicleType: 'auto',
          },
          {
            label: 'Drop final passenger at Festival Ground',
            target: { x: -48, z: 44 },
            triggerRadius: 8.0,
            requiresVehicleType: 'auto',
          },
        ];
      case 7:
        return [
          {
            label: 'Collect fresh Tomatoes & Chilies at Village Market (1/3)',
            target: { x: 28, z: -24 },
            triggerRadius: 6.5,
            requiresInteract: true,
          },
          {
            label: 'Collect Festival Jaggery at Sri Lakshmi Grocery (2/3)',
            target: { x: -9.4, z: 18 },
            triggerRadius: 6.0,
            requiresInteract: true,
          },
          {
            label: 'Collect Tea Biscuits at Ramu Tea Stall (3/3)',
            target: { x: 9.2, z: 44 },
            triggerRadius: 6.0,
            requiresInteract: true,
          },
        ];
      case 8:
        return [
          {
            label: 'Reach the Festival Ground Stage and join the Folk Dance (Press E)',
            target: { x: -54, z: 44 },
            triggerRadius: 7.0,
            requiresInteract: true,
            requiresMiniGame: 'dance',
          },
        ];
      case 9:
        return [
          { label: 'Checkpoint 1/6 — Main Bazaar Crossroads (On Motorcycle)', target: { x: 0, z: 0 }, triggerRadius: 8.5, requiresVehicleType: 'motorcycle' },
          { label: 'Checkpoint 2/6 — Sri Ramalayam Temple Gate', target: { x: 0, z: -54 }, triggerRadius: 8.5, requiresVehicleType: 'motorcycle' },
          { label: 'Checkpoint 3/6 — Tractor Yard Mud Track', target: { x: 46, z: -42 }, triggerRadius: 9.0, requiresVehicleType: 'motorcycle' },
          { label: 'Checkpoint 4/6 — Cricket Ground Straight', target: { x: 52, z: 36 }, triggerRadius: 9.0, requiresVehicleType: 'motorcycle' },
          { label: 'Checkpoint 5/6 — Village Entrance Arch', target: { x: 0, z: 74 }, triggerRadius: 9.0, requiresVehicleType: 'motorcycle' },
          { label: 'Checkpoint 6/6 — Festival Ground Finish Line!', target: { x: -46, z: 44 }, triggerRadius: 9.5, requiresVehicleType: 'motorcycle' },
        ];
      case 10:
      default:
        return [
          {
            label: 'Arrive at the Festival Ground Stage for the Grand Legend Celebration!',
            target: { x: -54, z: 44 },
            triggerRadius: 8.0,
            requiresInteract: false,
            onEnterDialogue: COMEDY_DIALOGUES.finale_legend[0],
          },
        ];
    }
  }

  private emitDialogue(line: TeluguLine): void {
    const store = useGameStore.getState();
    store.showDialogue({
      speaker: line.speaker,
      telugu: line.telugu,
      english: line.english,
      expression: line.expression,
      durationMs: 4600,
    });
    teluguVoice.speak(line.telugu, store.audio);
  }

  public update(dt: number, ctx: MissionRuntimeContext, interactPressed: boolean): void {
    if (this.activeMissionId === null || this.stepIdx >= this.steps.length) return;
    const def = getMissionDef(this.activeMissionId);
    const step = this.steps[this.stepIdx];

    // Update countdown timer if active
    if (this.timer !== null) {
      this.timer -= dt;
      if (this.timer <= 0) {
        audioManager.playComedyStinger();
        useGameStore.getState().triggerComedyFlash('సమయం ముగిసింది! మళ్ళీ ట్రై చేద్దాం మావా!');
        this.startMission(this.activeMissionId);
        return;
      }
    }

    const dist = Math.hypot(ctx.playerPos.x - step.target.x, ctx.playerPos.z - step.target.z);
    const vehicleOk =
      !step.requiresVehicleType || ctx.activeVehicleType === step.requiresVehicleType;

    if (dist <= step.triggerRadius && vehicleOk) {
      if (step.requiresMiniGame && !this.miniGameLaunched && (!step.requiresInteract || interactPressed)) {
        this.miniGameLaunched = true;
        useGameStore.getState().openMiniGame(step.requiresMiniGame, (won) => {
          this.miniGameLaunched = false;
          if (won) {
            this.advanceStep(ctx);
          } else {
            audioManager.playComedyStinger();
            useGameStore.getState().triggerComedyFlash('పర్లేదు మావా! మరోసారి ట్రై చెయ్!');
          }
        });
        return;
      }

      if (!step.requiresMiniGame && (!step.requiresInteract || interactPressed)) {
        if (step.requiresInteract) {
          ctx.triggerPickupAnim();
        }
        if (step.onEnterDialogue) {
          this.emitDialogue(step.onEnterDialogue);
        }
        this.advanceStep(ctx);
        return;
      }
    }

    this.syncHUD(def.title, def.teluguTitle);
  }

  private advanceStep(ctx: MissionRuntimeContext): void {
    if (this.activeMissionId === null) return;
    const missionId = this.activeMissionId;
    const def = getMissionDef(missionId);
    audioManager.playPickup();

    this.stepIdx++;
    if (this.stepIdx < this.steps.length) {
      this.syncHUD(def.title, def.teluguTitle);
      return;
    }

    // Mission Complete!
    this.activeMissionId = null;
    this.timer = null;
    audioManager.playMissionSuccess();
    ctx.triggerComedyZoom(2.8);

    if (def.unlockVehicle === 'jangala_motorcycle') {
      ctx.unlockMotorcycle();
    }

    const isFinale = missionId === 10;
    if (isFinale) {
      ctx.setFireworks(true);
      ctx.setAllNPCsCheering(true);
      ctx.triggerDanceAnim();
      audioManager.setFestivalPercussion(true);
    }

    const store = useGameStore.getState();
    store.setActiveMission(null);
    store.completeMission(
      missionId,
      def.rewardCoins,
      {
        missionId: def.id,
        title: def.title,
        teluguTitle: def.teluguTitle,
        rewardCoins: def.rewardCoins,
        unlockedItem: def.unlockVehicle ? "Jangala's Royal Motorcycle" : undefined,
        comedyLine: def.comedyCompletionLine,
        isFinalLegend: isFinale,
      },
      def.unlockVehicle
    );
    teluguVoice.speak(def.comedyCompletionLine, store.audio);
  }

  private syncHUD(title: string, teluguTitle: string): void {
    if (this.activeMissionId === null || this.stepIdx >= this.steps.length) return;
    const step = this.steps[this.stepIdx];
    const hud: MissionProgressHUD = {
      id: this.activeMissionId,
      title,
      teluguTitle,
      objectiveText: step.label,
      stepText: `Step ${this.stepIdx + 1} / ${this.steps.length}`,
      timerSeconds: this.timer !== null ? Math.ceil(this.timer) : null,
      targetPos: step.target,
      checkpointIndex: this.activeMissionId === 9 ? this.stepIdx + 1 : undefined,
      checkpointTotal: this.activeMissionId === 9 ? this.steps.length : undefined,
    };
    useGameStore.getState().setActiveMission(hud);
  }
}
