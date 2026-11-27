import { TICK_SECONDS } from '@repo/consts';

import {
  bodiesEqual,
  bodyTouchesTile,
  copyBody,
  createBody,
  type MovementInput,
  type PhysicsBody,
  stepBody,
  type TileQuery,
} from './physics';

interface PredictedInput {
  inputNumber: number;
  input: MovementInput;
  respawnBefore: boolean;
  state: PhysicsBody;
}

export interface AuthoritativeMoveState {
  inputNumber: number;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  onGround: boolean;
}

export interface ReconcileResult {
  corrected: boolean;
  difference: number;
}

export interface PredictionWorld {
  isSolid: TileQuery;
  isDamaging: TileQuery;
  spawn: () => { x: number; y: number };
}

const RECONCILE_TOLERANCE = 1e-6;

export class MovementPredictor {
  readonly body: PhysicsBody;
  readonly previous: PhysicsBody;
  private readonly history: PredictedInput[] = [];
  private readonly authoritative = createBody(0, 0);
  lastAcknowledgedInputNumber = 0;
  lastInputNumber = 0;
  private respawnPending = false;

  constructor(x: number, y: number) {
    this.body = createBody(x, y);
    this.previous = createBody(x, y);
  }

  reset(x: number, y: number, lastInputNumber: number): void {
    this.body.x = x;
    this.body.y = y;
    this.body.velocityX = 0;
    this.body.velocityY = 0;
    this.body.onGround = false;
    copyBody(this.body, this.previous);
    this.history.length = 0;
    this.lastAcknowledgedInputNumber = lastInputNumber;
    this.lastInputNumber = lastInputNumber;
    this.respawnPending = false;
  }

  private moveToSpawn(body: PhysicsBody, world: PredictionWorld): void {
    const spawn = world.spawn();
    body.x = spawn.x;
    body.y = spawn.y;
    body.velocityX = 0;
    body.velocityY = 0;
    body.onGround = false;
  }

  get pendingInputCount(): number {
    return this.lastInputNumber - this.lastAcknowledgedInputNumber;
  }

  applyInput(input: MovementInput, world: PredictionWorld): { inputNumber: number; touchedDamagingTile: boolean } {
    const respawnBefore = this.respawnPending;
    this.respawnPending = false;
    if (respawnBefore) this.moveToSpawn(this.body, world);
    copyBody(this.body, this.previous);
    const inputNumber = ++this.lastInputNumber;
    stepBody(this.body, input, TICK_SECONDS, world.isSolid);
    const touchedDamagingTile = bodyTouchesTile(this.body, world.isDamaging);
    const entry: PredictedInput = {
      inputNumber,
      input: { left: input.left, right: input.right, jump: input.jump },
      respawnBefore,
      state: copyBody(this.body, createBody(0, 0)),
    };
    this.history.push(entry);
    return { inputNumber, touchedDamagingTile };
  }

  respawnBeforeNextInput(world: PredictionWorld): void {
    this.respawnPending = true;
    this.moveToSpawn(this.body, world);
    copyBody(this.body, this.previous);
  }

  reconcile(result: AuthoritativeMoveState, world: PredictionWorld): ReconcileResult {
    if (result.inputNumber < this.lastAcknowledgedInputNumber) return { corrected: false, difference: 0 };
    this.lastAcknowledgedInputNumber = result.inputNumber;
    this.authoritative.x = result.x;
    this.authoritative.y = result.y;
    this.authoritative.velocityX = result.velocityX;
    this.authoritative.velocityY = result.velocityY;
    this.authoritative.onGround = result.onGround;

    let matchIndex = -1;
    for (let index = 0; index < this.history.length; index++) {
      if (this.history[index]?.inputNumber === result.inputNumber) {
        matchIndex = index;
        break;
      }
    }
    const predicted = matchIndex >= 0 ? this.history[matchIndex] : undefined;
    this.history.splice(0, matchIndex + 1);

    if (predicted && bodiesEqual(predicted.state, this.authoritative, RECONCILE_TOLERANCE)) {
      return { corrected: false, difference: 0 };
    }
    if (!predicted && this.history.length > 0) {
      return { corrected: false, difference: 0 };
    }

    const difference = predicted
      ? Math.hypot(predicted.state.x - this.authoritative.x, predicted.state.y - this.authoritative.y)
      : Math.hypot(this.body.x - this.authoritative.x, this.body.y - this.authoritative.y);
    const visualX = this.body.x;
    const visualY = this.body.y;
    copyBody(this.authoritative, this.body);
    for (const entry of this.history) {
      if (entry.respawnBefore) this.moveToSpawn(this.body, world);
      stepBody(this.body, entry.input, TICK_SECONDS, world.isSolid);
      copyBody(this.body, entry.state);
    }
    if (this.respawnPending) this.moveToSpawn(this.body, world);
    this.previous.x += this.body.x - visualX;
    this.previous.y += this.body.y - visualY;
    return { corrected: difference > RECONCILE_TOLERANCE, difference };
  }
}
