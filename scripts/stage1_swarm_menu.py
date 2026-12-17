#!/usr/bin/env python3
"""Stage 1: Swarm menu."""
import pygame, sys, random, math, os, subprocess
from pygame.locals import *

FPS = 60
W, H = 640, 380
BLACK = (10,10,14)
CYAN = (80,220,220)
GREEN = (90,180,90)
RED = (220,90,90)

class Particle:
    __slots__ = ('x','y','vx','vy','life')
    def __init__(self):
        self.x = random.uniform(0, W)
        self.y = random.uniform(0, H)
        a = random.uniform(0, 2*math.pi)
        s = random.uniform(0.2, 1.2)
        self.vx = math.cos(a)*s
        self.vy = math.sin(a)*s
        self.life = random.uniform(60, 300)

class SwarmMenu:
    def __init__(self):
        pygame.init()
        self.screen = pygame.display.set_mode((W,H))
        pygame.display.set_caption('Vanguard Arena — Swarm Control Panel')
        self.clock = pygame.time.Clock()
        self.running = True
        self.title = 'VANGUARD ARENA — Swarm'
        self.options = [
            ('Launch Swarm View', 'stage2_launch.py', GREEN),
            ('Quit', '', RED),
        ]
        self.selected = 0
        self.hover = 0
        self.particles = [Particle() for _ in range(120)]
        self.tick = 0
        self.font = pygame.font.SysFont('monospace', 16)
        self.lg = pygame.font.SysFont('monospace', 22)
        self.title_font = pygame.font.SysFont('monospace', 18)

    def tick_particles(self):
        for p in self.particles:
            p.x += p.vx
            p.y += p.vy
            if p.x < 0: p.x = W
            if p.x > W: p.x = 0
            if p.y < 0: p.y = H
            if p.y > H: p.y = 0
            p.life -= 1
            if p.life <= 0:
                a = random.uniform(0, 2*math.pi)
                s = random.uniform(0.2, 1.2)
                p.vx = math.cos(a)*s
                p.vy = math.sin(a)*s
                p.life = random.uniform(60, 300)

    def draw(self):
        self.screen.fill(BLACK)
        for p in self.particles:
            col = (GREEN[0], GREEN[1], GREEN[2])
            sz = max(1, int(2 * (p.life/300)))
            pygame.draw.circle(self.screen, col, (int(p.x), int(p.y)), sz, 0)
        t = self.title_font.render(self.title, True, CYAN)
        self.screen.blit(t, (W//2 - t.get_width()//2, 50))
        for i, (label, cmd, col) in enumerate(self.options):
            y = 120 + i*40
            if i == self.selected:
                pygame.draw.rect(self.screen, (40,40,50), (40, y-18, W-80, 34), 0)
                pygame.draw.rect(self.screen, (200,200,200), (40, y-18, W-80, 34), 2)
            elif i == self.hover:
                pygame.draw.rect(self.screen, (30,30,38), (40, y-18, W-80, 34), 0)
            s = self.font.render(label, True, col)
            self.screen.blit(s, (W//2 - s.get_width()//2, y))
        pygame.display.flip()

    def handle(self):
        for e in pygame.event.get():
            if e.type == QUIT:
                self.running = False
            elif e.type == KEYDOWN:
                if e.key == K_UP:
                    self.selected = (self.selected - 1) % len(self.options)
                elif e.key == K_DOWN:
                    self.selected = (self.selected + 1) % len(self.options)
                elif e.key == K_RETURN or e.key == K_KP_ENTER:
                    if self.selected == 0:
                        script_dir = os.path.dirname(os.path.abspath(__file__))
                        subprocess.Popen([sys.executable, 'stage2_launch.py'],
                                         cwd=script_dir,
                                         start_new_session=True)
                        pygame.time.wait(200)
                    else:
                        self.running = False
                elif e.key == K_ESCAPE:
                    self.running = False
            elif e.type == MOUSEMOTION:
                mx, my = e.pos
                self.hover = -1
                for i, (label, cmd, col) in enumerate(self.options):
                    y = 120 + i*40
                    if 40 < mx < W-40 and y-18 < my < y+16:
                        self.hover = i

    def loop(self):
        while self.running:
            self.tick_particles()
            self.handle()
            self.draw()
            self.clock.tick(FPS)
        pygame.quit()

if __name__ == '__main__':
    SwarmMenu().loop()
