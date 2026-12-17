#!/usr/bin/env python3
"""Stage 2: Launch the swarm."""
import pygame, sys, random, math, time, datetime
from pygame.locals import *

# --- config ---
FPS = 60
SWARM = 40          # number of bugs
AREA_W = 4.0
AREA_H = 2.4
VEL_MAX = 1.5
PULSE_LIFETIME = 6.0
DEBUG = '-d' in sys.argv

BLACK = (10, 10, 14)
SWARM_COL = (90, 160, 90)
BUG_RADIUS = 6.0

class Bug:
    __slots__ = ('x','y','vx','vy','pulse','active')
    def __init__(self):
        self.x = random.uniform(-AREA_W/2, AREA_W/2)
        self.y = random.uniform(0.0, AREA_H)
        ang = random.uniform(0, 2*math.pi)
        self.vx = math.cos(ang) * VEL_MAX
        self.vy = math.sin(ang) * VEL_MAX
        self.pulse = 0.0
        self.active = True

    def tick(self, dt, pulse_list):
        self.x += self.vx * dt
        self.y += self.vy * dt
        if self.x < -AREA_W/2:
            self.vx = abs(self.vx)
            self.x = -AREA_W/2
        if self.x > AREA_W/2:
            self.vx = -abs(self.vx)
            self.x = AREA_W/2
        if self.y < 0.0:
            self.vy = abs(self.vy)
            self.y = 0.0
        if self.y > AREA_H:
            self.vy = -abs(self.vy)
            self.y = AREA_H
        if random.random() < 0.002:
            self.vx *= -1
            self.vy *= -1
        if self.pulse > 0.0:
            self.pulse = max(0.0, self.pulse - dt)
        if random.random() < 0.005:
            self.pulse = PULSE_LIFETIME
            pulse_list.append(self.pulse)

class Pulse:
    __slots__ = ('owner','life','x','y')
    def __init__(self, owner, life, x, y):
        self.owner = owner
        self.life = life
        self.x = x
        self.y = y

def main():
    pygame.init()
    screen = pygame.display.set_mode((640, 360), RESIZABLE)
    clock = pygame.time.Clock()
    pygame.display.set_caption('Vanguard Arena — Swarm View')

    bugs = [Bug() for _ in range(SWARM)]
    pulses = []      # list of (owner_bug_ref, life)
    running = True
    paused = False
    paused_menu = False

    # initial pulse injection
    for b in bugs[:5]:
        b.pulse = PULSE_LIFETIME
        pulses.append((b, PULSE_LIFETIME))

    font = pygame.font.SysFont('monospace', 14)
    big_font = pygame.font.SysFont('monospace', 22)

    while running:
        for e in pygame.event.get():
            if e.type == QUIT:
                running = False
            elif e.type == KEYDOWN:
                if e.key == K_p:
                    paused = not paused
                elif e.key == K_ESCAPE:
                    paused = False if paused else True
                    paused_menu = False
                elif e.type == KEYDOWN and e.key == K_m:
                    paused_menu = not paused_menu
                elif e.key == K_SPACE and paused_menu:
                    paused_menu = False
                    paused = False
                elif e.key == K_F1:
                    for b in bugs:
                        b.vx *= -1
                        b.vy *= -1
                elif e.key == K_F2:
                    for b in bugs:
                        b.pulse = PULSE_LIFETIME
                        pulses.append((b, PULSE_LIFETIME))

        if not paused:
            dt = min(clock.tick(FPS) / 1000.0, 0.1)
            for b in bugs:
                b.tick(dt, [p[1] for p in pulses])
        else:
            clock.tick(FPS)

        # clean old pulses
        pulses = [(b, life) for (b, life) in pulses if life > 0.0]
        for i, (b, life) in enumerate(pulses):
            pulses[i] = (b, life - (0.0 if paused else min(clock.get_time()/1000.0, 0.1)))

        # --- rendering ---
        w, h = screen.get_size()
        screen.fill(BLACK)
        # background grid
        gx = w / AREA_W
        gy = h / AREA_H
        for i in range(int(AREA_W)+1):
            pygame.draw.line(screen, (30,30,38), (i*gx, 0), (i*gx, h), 1)
        for j in range(int(AREA_H)+1):
            pygame.draw.line(screen, (30,30,38), (0, j*gy), (w, j*gy), 1)

        # pulses as rings at bug positions
        for (b, life) in pulses:
            t = life / PULSE_LIFETIME
            rad = BUG_RADIUS * (1 + t * 3.0)
            sx = int((b.x + AREA_W/2) / AREA_W * w)
            sy = int((b.y / AREA_H) * h)
            alpha = int(180 * max(0.0, t))
            col = (SWARM_COL[0], SWARM_COL[1], SWARM_COL[2])
            pygame.draw.circle(screen, (*col, alpha), (sx, sy), int(rad), 1)

        # draw bugs
        for b in bugs:
            sx = int((b.x + AREA_W/2) / AREA_W * w)
            sy = int((b.y / AREA_H) * h)
            if b.pulse > 0.0:
                glow = int(120 * (b.pulse / PULSE_LIFETIME))
                pygame.draw.circle(screen, (*SWARM_COL, glow), (sx, sy), int(BUG_RADIUS*1.4), 0)
            pygame.draw.circle(screen, SWARM_COL, (sx, sy), int(BUG_RADIUS), 0)
            dx = b.vx * 3.0
            dy = b.vy * 3.0
            pygame.draw.line(screen, (180,220,180), (sx, sy),
                             (sx - int(dx), sy - int(dy)), 1)

        # HUD
        info = f'bugs: {len(bugs)}  |  '
        info += 'paused: ON' if paused else 'paused: OFF'
        surf = font.render(info, True, (150,150,150))
        screen.blit(surf, (10, 10))
        keys = 'SPACE resume  P toggle  M menu  ESC  F1 flip  F2 pulse all'
        s2 = font.render(keys, True, (120,120,120))
        screen.blit(s2, (10, 30))

        if paused:
            overlay = pygame.Surface((w, h), pygame.SRCALPHA)
            overlay.fill((0,0,0,120))
            screen.blit(overlay, (0,0))
            if paused_menu:
                title = big_font.render('PAUSED - Swarm View', True, (240,240,240))
                sub = font.render('[P] toggle pause  [M] menu  [SPACE] resume  [F1] flip  [F2] pulse all', True, (180,180,180))
                screen.blit(title, (w//2 - title.get_width()//2, h//2 - 40))
                screen.blit(sub, (w//2 - sub.get_width()//2, h//2 + 10))
            else:
                t = big_font.render('PAUSED', True, (240,240,240))
                screen.blit(t, (w//2 - t.get_width()//2, h//2 - 10))

        pygame.display.flip()

    pygame.quit()
    sys.exit()

if __name__ == '__main__':
    main()
