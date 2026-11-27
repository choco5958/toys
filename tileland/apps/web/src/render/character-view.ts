import { PLAYER_WIDTH } from '@repo/consts';
import { Container, Graphics, Sprite, Text } from 'pixi.js';

import type { CharacterTextures } from './textures';

const FRAME = 32;
const FRAME_OFFSET_X = (FRAME - PLAYER_WIDTH) / 2;
const FRAME_OFFSET_Y = 2;
const WALK_FRAME_DISTANCE = 6;
const PUNCH_MILLISECONDS = 180;
const BUBBLE_MAX_WIDTH = 200;

export class CharacterView {
  readonly root = new Container();
  readonly overlay = new Container();
  private readonly body = new Container();
  private readonly feet: Sprite;
  private readonly pants: Sprite;
  private readonly torso: Sprite;
  private readonly shirt: Sprite;
  private readonly arm: Sprite;
  private readonly head: Sprite;
  private readonly hair: Sprite;
  private readonly eyes: Sprite;
  private readonly face: Sprite;
  private readonly nameTag: Text;
  private bubble: Container | null = null;
  private bubbleExpiresAt = 0;
  private walkDistance = 0;
  private lastX: number | null = null;
  private facing = 1;
  private punchStartedAt = -Infinity;
  private blinkTimer = Math.random() * 3000;

  constructor(
    private readonly textures: CharacterTextures,
    name: string,
    isMe: boolean
  ) {
    const sprite = (texture: CharacterTextures['body'][number]) => new Sprite(texture);
    this.feet = sprite(textures.feet[1] ?? textures.arm);
    this.pants = sprite(textures.pants[4] ?? textures.arm);
    this.torso = sprite(textures.body[0] ?? textures.arm);
    this.shirt = sprite(textures.shirt[1] ?? textures.arm);
    this.head = sprite(textures.head[0] ?? textures.arm);
    this.hair = sprite(textures.hair[2] ?? textures.arm);
    this.eyes = sprite(textures.eyes[0] ?? textures.arm);
    this.face = sprite(textures.face[0] ?? textures.arm);
    this.arm = new Sprite(textures.arm);
    this.torso.tint = 0xffcc99;
    this.head.tint = 0xffcc99;
    this.arm.tint = 0xffcc99;
    this.arm.anchor.set(0.5, 0.1);
    this.arm.position.set(16, 17);
    this.body.addChild(
      this.feet,
      this.pants,
      this.torso,
      this.shirt,
      this.arm,
      this.head,
      this.hair,
      this.face,
      this.eyes
    );
    this.body.pivot.set(FRAME / 2, 0);
    this.body.position.set(FRAME / 2, 0);
    this.root.addChild(this.body);
    this.nameTag = new Text({
      text: name,
      style: {
        fontFamily: 'Galmuri11',
        fontSize: 12,
        fill: isMe ? '#fff8e7' : '#fff8e7',
        stroke: { color: '#000000', width: 3 },
      },
      resolution: 2,
    });
    this.nameTag.anchor.set(0.5, 1);
    this.overlay.addChild(this.nameTag);
  }

  punch(now: number, towardX: number): void {
    this.punchStartedAt = now;
    if (this.lastX !== null) this.facing = towardX >= this.lastX + PLAYER_WIDTH / 2 ? 1 : -1;
  }

  say(text: string, now: number, durationMilliseconds: number): void {
    if (this.bubble) this.bubble.destroy({ children: true });
    const label = new Text({
      text,
      style: {
        fontFamily: 'Pretendard',
        fontSize: 14,
        fontWeight: '500',
        fill: '#000000',
        wordWrap: true,
        wordWrapWidth: BUBBLE_MAX_WIDTH,
        breakWords: true,
      },
      resolution: 2,
    });
    const padding = 6;
    const width = Math.ceil(label.width) + padding * 2;
    const height = Math.ceil(label.height) + padding * 2;
    const bubble = new Container();
    const background = new Graphics()
      .roundRect(-width / 2, -height - 8, width, height, 6)
      .fill(0xffffff)
      .stroke({ color: 0x000000, width: 2 })
      .poly([-6, -9, 0, 0, 6, -9])
      .fill(0xffffff)
      .moveTo(-6, -8)
      .lineTo(0, 0)
      .lineTo(6, -8)
      .stroke({ color: 0x000000, width: 2 });
    bubble.addChild(background);
    label.position.set(-width / 2 + padding, -height - 8 + padding);
    bubble.addChild(label);
    this.bubble = bubble;
    this.bubbleExpiresAt = now + durationMilliseconds;
    this.overlay.addChild(bubble);
  }

  hasBubble(): boolean {
    return this.bubble !== null;
  }

  update(x: number, y: number, now: number, deltaMilliseconds: number): void {
    const drawX = Math.round(x - FRAME_OFFSET_X);
    const drawY = Math.round(y - FRAME_OFFSET_Y);
    if (this.lastX !== null) {
      const deltaX = x - this.lastX;
      if (Math.abs(deltaX) > 0.01) {
        this.walkDistance += Math.abs(deltaX);
        if (now - this.punchStartedAt > PUNCH_MILLISECONDS) this.facing = deltaX > 0 ? 1 : -1;
      } else {
        this.walkDistance = 0;
      }
    }
    this.lastX = x;
    const walkFrame = this.walkDistance === 0 ? 0 : Math.floor(this.walkDistance / WALK_FRAME_DISTANCE) % 4;
    const bodyFrame = walkFrame;
    this.feet.x = walkFrame === 1 ? -1 : walkFrame === 3 ? 1 : 0;
    this.torso.texture = this.textures.body[bodyFrame] ?? this.torso.texture;
    this.head.texture = this.textures.head[bodyFrame] ?? this.head.texture;
    const bob = bodyFrame === 1 || bodyFrame === 3 ? 1 : 0;
    this.shirt.y = bob;
    this.pants.y = bob;
    this.hair.y = bob - 24;
    this.eyes.y = bob;
    this.face.y = bob;
    this.arm.y = 17 + bob;
    this.blinkTimer -= deltaMilliseconds;
    if (this.blinkTimer < 0) this.blinkTimer = 2500 + Math.random() * 2500;
    this.eyes.texture = (this.blinkTimer < 120 ? this.textures.eyes[3] : this.textures.eyes[0]) ?? this.eyes.texture;
    const punchProgress = (now - this.punchStartedAt) / PUNCH_MILLISECONDS;
    this.arm.rotation = punchProgress >= 0 && punchProgress < 1 ? -Math.sin(punchProgress * Math.PI) * 1.6 : 0;
    this.body.scale.x = this.facing;
    this.root.position.set(drawX, drawY);
    this.nameTag.position.set(drawX + FRAME / 2, drawY - 2);
    if (this.bubble) {
      if (now >= this.bubbleExpiresAt) {
        this.bubble.destroy({ children: true });
        this.bubble = null;
      } else {
        this.bubble.position.set(drawX + FRAME / 2, drawY - 18);
      }
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.overlay.destroy({ children: true });
  }
}
