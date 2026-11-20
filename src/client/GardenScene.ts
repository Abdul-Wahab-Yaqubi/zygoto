import Phaser from 'phaser';

export type Controls = { left: boolean; right: boolean; jump: boolean };
export type Progress = { seeds: number; seconds: number; won: boolean };

const WIDTH = 800;
const HEIGHT = 480;
export const SEED_COUNT = 5;

export class GardenScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private portal!: Phaser.GameObjects.Arc;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
  private leftKey: Phaser.Input.Keyboard.Key | undefined;
  private rightKey: Phaser.Input.Keyboard.Key | undefined;
  private jumpKey: Phaser.Input.Keyboard.Key | undefined;
  private seeds = 0;
  private elapsed = 0;
  private displayedSecond = 0;
  private started = false;
  private won = false;
  private lastGrounded = -Infinity;
  private jumpRequested = -Infinity;

  constructor(
    private controls: Controls,
    private onProgress: (progress: Progress) => void
  ) {
    super('garden');
  }

  create() {
    this.seeds = 0;
    this.elapsed = 0;
    this.displayedSecond = 0;
    this.started = false;
    this.won = false;
    this.lastGrounded = -Infinity;
    this.jumpRequested = -Infinity;
    this.clearControls();
    this.makeTextures();
    this.drawGarden();

    const platforms = this.physics.add.staticGroup();
    const ledges = [
      { x: 400, y: 456, width: 800, height: 48 },
      { x: 195, y: 365, width: 142, height: 20 },
      { x: 354, y: 295, width: 142, height: 20 },
      { x: 519, y: 225, width: 150, height: 20 },
      { x: 695, y: 155, width: 176, height: 20 },
    ];

    for (const ledge of ledges) {
      const platform = this.add.rectangle(
        ledge.x,
        ledge.y,
        ledge.width,
        ledge.height,
        0x293d37
      );
      platforms.add(platform);
      this.add.rectangle(
        ledge.x,
        ledge.y - ledge.height / 2 + 2,
        ledge.width,
        4,
        0x79976a
      );
      for (
        let x = ledge.x - ledge.width / 2 + 14;
        x < ledge.x + ledge.width / 2;
        x += 22
      ) {
        this.add.rectangle(x, ledge.y + 6, 4, 5, 0x3a5343);
      }
    }

    this.player = this.physics.add.sprite(64, 404, 'zygote');
    this.player.setCollideWorldBounds(true).setDepth(3);
    this.player.body?.setSize(24, 30).setOffset(8, 8);
    this.physics.add.collider(this.player, platforms);

    const seedPositions = [
      { x: 192, y: 330 },
      { x: 354, y: 260 },
      { x: 516, y: 190 },
      { x: 639, y: 120 },
      { x: 706, y: 120 },
    ];
    for (const position of seedPositions) {
      const seed = this.physics.add.staticImage(position.x, position.y, 'seed');
      const halo = this.add.circle(position.x, position.y, 18, 0xd6ed9a, 0.06);
      this.tweens.add({
        targets: halo,
        scale: 1.3,
        alpha: 0.15,
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
      this.physics.add.overlap(this.player, seed, () => {
        if (!seed.active || this.won) return;
        seed.disableBody(true, true);
        halo.destroy();
        this.seeds += 1;
        this.sparkle(position.x, position.y);
        if (this.seeds === SEED_COUNT) {
          this.portal.setStrokeStyle(4, 0xd6ed9a).setFillStyle(0xc2e880, 0.22);
          this.add
            .text(749, 62, 'READY', {
              fontFamily: 'monospace',
              fontSize: '10px',
              color: '#d6ed9a',
            })
            .setOrigin(0.5);
        }
        this.report();
      });
    }

    this.portal = this.add
      .circle(749, 111, 27, 0x789b8b, 0.08)
      .setStrokeStyle(3, 0x58796c);
    this.add
      .circle(749, 111, 18, 0x789b8b, 0.08)
      .setStrokeStyle(1, 0x789b8b, 0.4);
    const exit = this.add.zone(749, 111, 44, 62);
    this.physics.add.existing(exit, true);
    this.physics.add.overlap(this.player, exit, () => {
      if (this.seeds !== SEED_COUNT || this.won) return;
      this.won = true;
      this.player.setVelocity(0, 0);
      this.physics.pause();
      this.sparkle(749, 111);
      this.report();
    });

    const thorns = this.physics.add.staticGroup();
    for (const x of [333, 351, 369, 548, 566, 584]) {
      const thorn = this.add.triangle(x, 422, 0, 20, 9, 0, 18, 20, 0xce8974);
      thorns.add(thorn);
      this.physics.add.overlap(this.player, thorn, () => this.respawn());
    }

    const keyboard = this.input.keyboard;
    this.cursors = keyboard?.createCursorKeys();
    this.leftKey = keyboard?.addKey('A');
    this.rightKey = keyboard?.addKey('D');
    this.jumpKey = keyboard?.addKey('W');
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearControls, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.clearControls, this);
    });
    this.physics.resume();
    this.report();
  }

  override update(time: number, delta: number) {
    if (this.won) return;
    const left =
      this.controls.left || this.cursors?.left.isDown || this.leftKey?.isDown;
    const right =
      this.controls.right ||
      this.cursors?.right.isDown ||
      this.rightKey?.isDown;
    const space =
      this.cursors && Phaser.Input.Keyboard.JustDown(this.cursors.space);
    const up = this.cursors && Phaser.Input.Keyboard.JustDown(this.cursors.up);
    const w = this.jumpKey && Phaser.Input.Keyboard.JustDown(this.jumpKey);
    const jump = this.controls.jump || space || up || w;
    this.controls.jump = false;
    if (left || right || jump) this.started = true;
    this.player.setVelocityX(left === right ? 0 : left ? -225 : 225);
    if (left || right) this.player.setFlipX(Boolean(left));

    if (this.player.body?.blocked.down) this.lastGrounded = time;
    if (jump) this.jumpRequested = time;
    if (time - this.jumpRequested < 130 && time - this.lastGrounded < 100) {
      this.player.setVelocityY(-470);
      this.lastGrounded = -Infinity;
      this.jumpRequested = -Infinity;
    }

    if (this.started) {
      this.elapsed += delta;
      const seconds = Math.floor(this.elapsed / 1000);
      if (seconds !== this.displayedSecond) {
        this.displayedSecond = seconds;
        this.report();
      }
    }
  }

  private clearControls() {
    this.controls.left = false;
    this.controls.right = false;
    this.controls.jump = false;
    this.input.keyboard?.resetKeys();
  }

  private respawn() {
    if (this.won) return;
    this.player.setPosition(64, 404).setVelocity(0, 0);
    this.lastGrounded = -Infinity;
    this.jumpRequested = -Infinity;
    this.cameras.main.flash(150, 206, 137, 116);
  }

  private report() {
    this.onProgress({
      seeds: this.seeds,
      seconds: this.displayedSecond,
      won: this.won,
    });
  }

  private sparkle(x: number, y: number) {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const dot = this.add.rectangle(x, y, 4, 4, 0xe2f4b6).setDepth(4);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * 34,
        y: y + Math.sin(angle) * 34,
        alpha: 0,
        duration: 420,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private makeTextures() {
    if (this.textures.exists('zygote')) return;
    const graphics = this.add.graphics();
    graphics.fillStyle(0xc8e99c);
    graphics.fillRoundedRect(4, 8, 32, 30, 11);
    graphics.fillStyle(0xe4f6c7);
    graphics.fillRoundedRect(8, 10, 24, 12, 6);
    graphics.fillStyle(0x182b26);
    graphics.fillRect(22, 18, 4, 6);
    graphics.fillRect(30, 18, 4, 6);
    graphics.fillStyle(0x99c26d);
    graphics.fillRect(9, 35, 8, 5);
    graphics.fillRect(26, 35, 8, 5);
    graphics.fillStyle(0xe4f6c7);
    graphics.fillRect(18, 2, 4, 8);
    graphics.fillStyle(0xa0c974);
    graphics.fillEllipse(26, 5, 12, 7);
    graphics.generateTexture('zygote', 40, 40);
    graphics.clear();
    graphics.fillStyle(0xe4f6b2);
    graphics.fillPoints(
      [
        new Phaser.Math.Vector2(12, 1),
        new Phaser.Math.Vector2(21, 12),
        new Phaser.Math.Vector2(12, 23),
        new Phaser.Math.Vector2(3, 12),
      ],
      true
    );
    graphics.fillStyle(0xffffff, 0.8);
    graphics.fillRect(10, 6, 3, 8);
    graphics.generateTexture('seed', 24, 24);
    graphics.destroy();
  }

  private drawGarden() {
    this.cameras.main.setBackgroundColor('#132722');
    const grid = this.add.graphics().lineStyle(1, 0x91b799, 0.045);
    for (let x = 0; x < WIDTH; x += 40) grid.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 40) grid.lineBetween(0, y, WIDTH, y);
    this.add.circle(670, 80, 120, 0xb0d49a, 0.025);
    this.add.circle(670, 80, 85, 0xb0d49a, 0.025);
    this.add.text(30, 26, 'HABITAT 01 / THE NURSERY', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#7f9d8b',
      letterSpacing: 2,
    });
    this.add
      .text(62, 365, 'YOU', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#bbd7a5',
      })
      .setOrigin(0.5);
    for (const x of [30, 97, 270, 435, 650, 767]) {
      const stem = this.add.graphics().lineStyle(2, 0x496749);
      stem.lineBetween(x, 432, x, 411);
      this.add.ellipse(x - 4, 415, 11, 5, 0x496749).setAngle(35);
      this.add.ellipse(x + 4, 407, 11, 5, 0x5b7954).setAngle(-35);
    }
    this.add
      .text(400, 465, 'GROW A LITTLE. GO A LITTLE FURTHER.', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#728a6b',
        letterSpacing: 3,
      })
      .setOrigin(0.5);
  }
}

export const createGarden = (parent: HTMLElement, scene: GardenScene) =>
  new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WIDTH,
    height: HEIGHT,
    backgroundColor: '#132722',
    pixelArt: true,
    scene,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 1000 }, debug: false },
    },
    audio: { noAudio: true },
    banner: false,
  });
