"""Gera public/modelos/<raça>.glb: a forma é modelada na Sculta (https://github.com/wrong-nebula/sculta)
e recebe os ossos e as animações do Shiba (shiba.glb), que Cao3D.tsx usa para medir e animar.

Uso: python scripts/racas.py [raça ...]      (precisa de numpy, scipy e do comando `sculta`)

Todas as raças têm a cernelha na mesma altura (H), porque o app escala o cão pelas medidas. Com isso as patas
ficam do tamanho das do Shiba e a passada continua certa; muda onde elas ficam e tudo o mais.
Eixos: x = lado (+ esquerda), f = frente (+ focinho), h = altura. Na Sculta (x, -f, h); no glTF (x, h, f).
Proporções com fonte: padrões FCI 148 (Dachshund), 253 (Pug) e 166 (Pastor Alemão). O resto é desenho.
"""
import json, struct, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator

MODELOS = Path(__file__).parent.parent / 'public' / 'modelos'
H = 2.35  # cernelha do Shiba, nas unidades do arquivo
OMBRO, QUADRIL = 0.98, -0.61  # f das juntas no Shiba

# tronco e cabeça: (f, topo, fundo, meia largura). orelha: (x, f, h, meia largura, meia espessura), da base à ponta
# (`orelha_em_pe`: larga de lado a lado, virada para a frente; senão larga em f, caída).
# pescoco e cauda: (f, h, raio). f_ombro/f_quadril: onde ficam as patas.
RACAS = {
    # corpo 1,75 x a altura; vão até o chão = 1/3 da altura (FCI 148)
    'dachshund': dict(
        f_ombro=1.70, f_quadril=-1.38, grossura=1.3, x_pata=0.02,
        tronco=[(2.28, 1.80, 1.35, .10), (2.12, 2.10, .98, .36), (1.75, 2.33, .80, .50), (1.2, 2.33, .78, .54), (.5, 2.22, .82, .53),
                (-.2, 2.2, .92, .50), (-.8, 2.25, 1.03, .47), (-1.3, 2.24, 1.10, .45), (-1.65, 2.08, 1.2, .34), (-1.83, 1.85, 1.45, .10)],
        pescoco=[(1.65, 1.75, .44), (2.02, 2.15, .37), (2.32, 2.6, .30), (2.62, 2.95, .29)],
        cabeca=[(2.42, 3.12, 2.88, .10), (2.52, 3.28, 2.72, .28), (2.75, 3.37, 2.62, .37), (3.0, 3.31, 2.64, .34), (3.22, 3.18, 2.65, .26),
                (3.55, 3.10, 2.68, .21), (3.85, 3.04, 2.70, .17), (3.98, 2.96, 2.78, .08)],
        orelha=[(.27, 2.72, 3.22, .12, .05), (.40, 2.74, 3.08, .20, .05), (.44, 2.78, 2.80, .25, .045), (.43, 2.83, 2.52, .24, .04), (.41, 2.86, 2.36, .12, .03)],
        olho=(.25, 3.13, 3.10, .055), nariz=(3.95, 2.94, .085),
        cauda=[(-1.65, 2.0, .15), (-2.1, 1.95, .115), (-2.6, 1.78, .08), (-3.05, 1.72, .03)],
    ),
    # corpo quadrado, peito largo, cabeça redonda de focinho curto, cauda enrolada sobre o quadril (FCI 253)
    'pug': dict(
        f_ombro=.80, f_quadril=-.42, grossura=1.25, x_pata=.08,
        tronco=[(1.30, 1.85, 1.45, .14), (1.14, 2.12, 1.18, .45), (.8, 2.33, 1.0, .61), (.4, 2.35, .99, .64), (0, 2.31, 1.05, .61),
                (-.4, 2.3, 1.16, .55), (-.75, 2.22, 1.28, .47), (-.98, 2.02, 1.42, .30), (-1.09, 1.85, 1.6, .10)],
        pescoco=[(.6, 1.85, .56), (.85, 2.2, .54), (1.0, 2.5, .50)],
        cabeca=[(.62, 2.95, 2.6, .14), (.72, 3.18, 2.36, .42), (.95, 3.36, 2.18, .62), (1.2, 3.38, 2.10, .66), (1.4, 3.28, 2.09, .62),
                (1.52, 3.08, 2.10, .52), (1.60, 2.84, 2.13, .42), (1.69, 2.74, 2.17, .35), (1.76, 2.66, 2.26, .22)],
        orelha=[(.40, 1.08, 3.26, .12, .05), (.57, 1.13, 3.22, .18, .05), (.67, 1.22, 3.05, .16, .045), (.68, 1.31, 2.86, .05, .03)],
        olho=(.36, 1.50, 2.80, .125), nariz=(1.70, 2.72, .11),
        # rugas da testa e boca caída: linhas (x, h) projetadas no rosto; o lado direito é espelhado
        tracos=[[(0, 3.02), (.10, 3.05), (.20, 3.02)], [(0, 3.14), (.13, 3.17), (.26, 3.12)], [(0, 2.62), (0, 2.50), (.12, 2.42), (.25, 2.36), (.33, 2.24)]],
        cauda=[(-.85, 2.12, .15), (-1.06, 2.30, .15), (-1.10, 2.52, .14), (-.95, 2.68, .13), (-.75, 2.62, .12), (-.73, 2.45, .10), (-.86, 2.42, .06)],
    ),
    # corpo ~14% mais longo que a altura; peito 47% dela; cabeça 40%, metade crânio e metade focinho (FCI 166)
    'pastor-alemao': dict(
        f_ombro=1.03, f_quadril=-.66, grossura=1.12, x_pata=.02, orelha_em_pe=True,
        tronco=[(1.5, 1.98, 1.55, .12), (1.36, 2.2, 1.32, .37), (1.05, 2.36, 1.24, .47), (.75, 2.36, 1.23, .50), (.3, 2.28, 1.25, .49),
                (-.2, 2.23, 1.36, .45), (-.6, 2.19, 1.45, .43), (-.9, 2.06, 1.45, .38), (-1.1, 1.90, 1.5, .26), (-1.2, 1.78, 1.6, .08)],
        pescoco=[(.85, 1.8, .55), (1.2, 2.2, .50), (1.42, 2.5, .43), (1.65, 2.78, .36)],
        cabeca=[(1.56, 2.95, 2.68, .12), (1.66, 3.12, 2.46, .33), (1.86, 3.20, 2.32, .41), (2.06, 3.13, 2.32, .38), (2.20, 2.98, 2.36, .28),
                (2.38, 2.90, 2.39, .225), (2.56, 2.86, 2.43, .185), (2.68, 2.78, 2.52, .09)],
        orelha=[(.23, 1.84, 3.02, .19, .09), (.27, 1.84, 3.20, .185, .08), (.30, 1.86, 3.42, .125, .06), (.31, 1.88, 3.62, .03, .025)],
        olho=(.275, 2.13, 2.90, .055), nariz=(2.65, 2.81, .085),
        cauda=[(-1.02, 1.95, .16), (-1.28, 1.65, .20), (-1.46, 1.2, .22), (-1.56, .8, .17), (-1.68, .5, .05)],
    ),
}

# patas do Shiba: (h, f - f da junta, meia profundidade, meia largura, x)
FRENTE = [(1.8, 0, .26, .09, .27), (1.5, .03, .25, .15, .31), (1.12, -.04, .18, .13, .34), (.9, -.05, .135, .11, .34), (.6, 0, .105, .092, .335),
          (.36, .05, .098, .09, .33), (.24, .08, .11, .10, .33), (.13, .15, .18, .13, .33), (.05, .17, .20, .135, .33), (0, .17, .18, .12, .33)]
TRAS = [(2.0, -.05, .28, .08, .24), (1.75, -.03, .43, .18, .29), (1.48, .0, .47, .20, .33), (1.22, .01, .38, .175, .355), (.98, -.14, .25, .13, .37),
        (.77, -.38, .175, .105, .37), (.61, -.54, .13, .088, .37), (.45, -.55, .102, .083, .37), (.26, -.45, .105, .092, .37),
        (.13, -.33, .18, .13, .37), (.05, -.30, .20, .135, .37), (0, -.30, .18, .12, .37)]


def suave(chaves, n):
    c = np.array(sorted(chaves), float)
    t = np.linspace(c[0, 0], c[-1, 0], n)
    return [(ti, *PchipInterpolator(c[:, 0], c[:, 1:])(ti)) for ti in t]


def secao(cx, cy, rx, ry, n=20):
    return '[' + ','.join(f'({cx + rx * np.cos(a):.4f},{cy + ry * np.sin(a):.4f})' for a in np.arange(n) * 2 * np.pi / n) + ']'


def deitado(chaves, n):  # loft ao longo de f
    return 'loft([' + ','.join(f'({f:.4f},{secao(0, (t + b) / 2, w, (t - b) / 2)})' for f, t, b, w in suave(chaves, n)) + ']) | rot(90,0,0)'


def pata(chaves, f0, g, dx):  # loft ao longo de h; lado esquerdo
    return 'loft([' + ','.join(f'({h:.4f},{secao(x + dx, -(f + f0), rx * g, rf * (1 + (g - 1) / 2))})' for h, f, rf, rx, x in suave(chaves, 26)) + '])'


def cano(pts, n=14):
    p = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]
    q = PchipInterpolator(s, p)(np.linspace(0, s[-1], n))
    cam = ','.join(f'(0,{-f:.4f},{h:.4f})' for f, h, _ in q)
    return f'sweep(circle2d(1,segs=16),[{cam}],scales=[{",".join(f"{r:.4f}" for *_, r in q)}],cap="round")'


def contas(pts, n=40):  # esferas em fila: aceita a cauda enrolada do Pug, que o sweep recusa
    p = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]
    q = PchipInterpolator(s, p)(np.linspace(0, s[-1], n))
    return 'union([' + ','.join(f'sphere({r:.4f},segs=12,at=(0,{-f:.4f},{h:.4f}))' for f, h, r in q) + '])'


def orelha(pts, em_pe=False, n=12):  # tira fechada de seções elípticas
    p = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))]
    q = PchipInterpolator(s, p)(np.linspace(0, s[-1], n))
    d = np.gradient(q[:, :3], axis=0)
    aneis = []
    for (x, f, h, w, e), t in zip(q, d / np.linalg.norm(d, axis=1)[:, None]):
        larg = np.array([1, 0, 0] if em_pe else [0, 1, 0], float)
        larg -= (larg @ t) * t
        larg /= np.linalg.norm(larg)
        fino = np.cross(larg, t)
        aneis.append([np.array([x, f, h]) + larg * w * np.cos(a) + fino * e * np.sin(a) for a in np.arange(12) * np.pi / 6])
    return np.array(aneis)


def modelar(r, pasta):
    """Roda a Sculta e devolve {parte: (vértices no glTF, faces)}."""
    g = r['grossura']
    script = (
        f'_tronco = {deitado(r["tronco"], 30)}\n'
        f'_pescoco = {cano(r["pescoco"])}\n'
        f'_cabeca = {deitado(r["cabeca"], 26)}\n'
        f'_cauda = {contas(r["cauda"])}\n'
        f'_pf = {pata(FRENTE, r["f_ombro"], g, r["x_pata"])}\n'
        f'_pt = {pata(TRAS, r["f_quadril"], g, r["x_pata"])}\n'
        '_patas = union([_pf, _pf | mirror(x), _pt, _pt | mirror(x)])\n'
        '_frente = _pescoco | smooth_add(_cabeca, 0.10, 0.03)\n'
        '_a = _tronco | smooth_add(_frente, 0.22, 0.03)\n'
        '_b = _a | smooth_add(_patas, 0.14, 0.03)\n'
        'corpo = _b | smooth_add(_cauda, 0.08, 0.03) | decimate(faces=5000)\n'
    )
    (pasta / 'cao.sculta').write_text(script)
    saida = pasta / 'cao.glb'
    ok = subprocess.run(['sculta', 'eval', '--strict', '--out', str(saida), str(pasta / 'cao.sculta')], capture_output=True, text=True)
    print(ok.stdout[-300:], ok.stderr[-600:])
    ok.check_returncode()
    j, bin_ = ler(saida)
    p = j['meshes'][0]['primitives'][0]
    corpo = soldar(acessor(j, bin_, p['attributes']['POSITION']).astype(float), acessor(j, bin_, p['indices']).reshape(-1, 3).astype(int))
    return corpo


# ---------- glTF ----------
TIPO = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5125: 'u4'}
COMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def ler(arq):
    b = Path(arq).read_bytes()
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:]


def acessor(j, bin_, i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    c = COMP[a['type']]
    return np.frombuffer(bin_, TIPO[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)


def soldar(v, f):
    _, i, inv = np.unique(np.round(v, 5), axis=0, return_index=True, return_inverse=True)
    f = inv.ravel()[f]
    return v[i], f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]


def matriz(no):
    x, y, z, w = np.array(no['rotation']) / np.linalg.norm(no['rotation'])
    m = np.eye(4)
    m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(no['scale'])
    m[:3, 3] = no['translation']
    return m


def normais(v, f):
    n = np.zeros_like(v)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]


def tubo_de_aneis(a):
    n, m, _ = a.shape
    v = np.vstack([a.reshape(-1, 3), a[0].mean(0), a[-1].mean(0)])
    f = []
    for k in range(m):
        q = (k + 1) % m
        for i in range(n - 1):
            f += [(i * m + k, (i + 1) * m + k, (i + 1) * m + q), (i * m + k, (i + 1) * m + q, i * m + q)]
        f += [(n * m, k, q), (n * m + 1, (n - 1) * m + q, (n - 1) * m + k)]
    return para_fora(v, np.array(f))


def para_fora(v, f):
    vol = np.einsum('ij,ij->', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]]))
    return v, (f if vol > 0 else f[:, ::-1])


def bola(c, raio, achata=(1, 1, 1), n=10):
    a = np.array([[[np.sin(t) * np.cos(p), np.cos(t), np.sin(t) * np.sin(p)] for p in np.arange(n) * 2 * np.pi / n] for t in np.linspace(.15, np.pi - .15, 7)])
    return tubo_de_aneis(np.array(c) + a * raio * np.array(achata))


def traco(pts, v, f, raio=.016, n=14):
    """Linha preta sobre o rosto: cada (x, h) vai para o ponto mais à frente da malha."""
    p = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    q = PchipInterpolator(s, p)(np.linspace(0, s[-1], n))
    a, b, c = (v[f[:, k]] for k in range(3))
    det = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
    det[abs(det) < 1e-12] = np.inf
    aneis = []
    for x, h in q:
        l1 = ((b[:, 1] - c[:, 1]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (h - c[:, 1])) / det
        l2 = ((c[:, 1] - a[:, 1]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (h - c[:, 1])) / det
        ok = (l1 >= -1e-6) & (l2 >= -1e-6) & (l1 + l2 <= 1 + 1e-6) & np.isfinite(det)
        aneis.append((x, h, (l1 * a[:, 2] + l2 * b[:, 2] + (1 - l1 - l2) * c[:, 2])[ok].max()))
    aneis = np.array(aneis)
    t = np.gradient(aneis, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    u = np.cross(t, [0, 0, 1.]); u /= np.linalg.norm(u, axis=1)[:, None]
    w = np.cross(u, t)
    g = np.arange(5) * 2 * np.pi / 5
    return tubo_de_aneis(aneis[:, None] + raio * (u[:, None] * np.cos(g)[None, :, None] + w[:, None] * np.sin(g)[None, :, None]))


def ossos_da_raca(r, pos):
    """Nova posição (glTF) de cada junta, a partir da do Shiba."""
    df, dt = r['f_ombro'] - OMBRO, r['f_quadril'] - QUADRIL
    p = {}
    for n, (x, y, z) in pos.items():
        lado = np.sign(x) * r['x_pata']
        if n.startswith(('Front', 'IKFront', 'FF.')): p[n] = (x + lado, y, z + df)
        elif n.startswith(('BackS', 'BackL', 'BackU', 'IKBack', 'FFB')): p[n] = (x + lado, y, z + dt)
        elif n.startswith(('Back', 'Torso')): p[n] = (0, y, z + np.interp(z, [QUADRIL, OMBRO], [dt, df]))
        else: p[n] = (x, y, z)
    nuca = r['cabeca'][1]
    base = np.array(r['pescoco'][0][:2]); topo = np.array([nuca[0] + .08, (nuca[1] + nuca[2]) / 2])
    for i, n in enumerate(['Neck1', 'Neck2', 'Neck3', 'Head']):
        f, h = base + (topo - base) * (.25 + .75 * i / 3)
        p[n] = (0, h, f)
    p['Head_end'] = (0, topo[1], topo[0] + .6)
    o = np.array(r['orelha'])[:, :3]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]
    for k, n in enumerate(['Ear1', 'Ear2', 'Ear3', 'Ear4']):
        q = [np.interp(s[-1] * k / 4, s, o[:, e]) for e in range(3)]
        for l, sg in (('.L', 1), ('.R', -1)): p[n + l] = (sg * q[0], q[2], q[1])
    c = np.array(r['cauda'])[:, :2]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    for n, k in (('Tail1', 0), ('Tail2', .33), ('Tail3', .66), ('Tail3_end', 1)):
        p[n] = (0, np.interp(s[-1] * k, s, c[:, 1]), np.interp(s[-1] * k, s, c[:, 0]))
    return {n: np.array(q, float) for n, q in p.items()}


# osso: (ponta do segmento, raio de influência)
SEG = {'Back': ('Torso', .55), 'Torso': ('Torso2', .55), 'Torso2': ('Torso3', .55), 'Torso3': ('Neck1', .5), 'Neck1': ('Neck2', .4), 'Neck2': ('Neck3', .38),
       'Neck3': ('Head', .36), 'Head': ('Head_end', .42), 'Tail1': ('Tail2', .15), 'Tail2': ('Tail3', .15), 'Tail3': ('Tail3_end', .15)}
for _l in ('.L', '.R'):
    SEG |= {f'FrontShoulder{_l}': (f'FrontUpperLeg{_l}', .2), f'FrontUpperLeg{_l}': (f'FrontLowerLeg{_l}', .18), f'FrontLowerLeg{_l}': (f'IKFrontLeg{_l}', .13),
            f'IKFrontLeg{_l}': (f'FF{_l}', .13), f'FF{_l}': (f'FF{_l}_end', .13), f'BackShoulder{_l}': (f'BackLeg{_l}', .22), f'BackLeg{_l}': (f'BackUpperLeg{_l}', .28),
            f'BackUpperLeg{_l}': (f'BackLowerLeg{_l}', .16), f'BackLowerLeg{_l}': (f'IKBackLeg{_l}', .12), f'IKBackLeg{_l}': (f'FFB{_l}', .13), f'FFB{_l}': (f'FFB{_l}_end', .13)}


def pesos(v, P, juntas, so=None):
    """Peso por distância ao segmento de cada osso, relativa ao raio dele; patas só puxam o próprio lado."""
    w = np.zeros((len(v), len(juntas)))
    for k, n in enumerate(juntas):
        if n not in SEG or (so and n not in so): continue
        a, b = P[n], P[SEG[n][0]]
        t = np.clip((v - a) @ (b - a) / max((b - a) @ (b - a), 1e-9), 0, 1)
        d = np.linalg.norm(v - (a + t[:, None] * (b - a)), axis=1) / SEG[n][1]
        w[:, k] = 1 / np.maximum(d, .05) ** 6
        if n.endswith('.L'): w[:, k] *= np.clip(v[:, 0] / .08, 0, 1)
        if n.endswith('.R'): w[:, k] *= np.clip(-v[:, 0] / .08, 0, 1)
    return w


def gravar(nome, r):
    j, b = ler(MODELOS / 'shiba.glb')
    nos = j['nodes']
    pai = {c: i for i, n in enumerate(nos) for c in n.get('children', [])}
    ordem = []
    def desce(i):
        ordem.append(i)
        for c in nos[i].get('children', []): desce(c)
    desce(0)
    M = {}
    for i in ordem: M[i] = (M[pai[i]] if i in pai else np.eye(4)) @ matriz(nos[i])
    pos = {nos[i]['name']: M[i][:3, 3] for i in ordem}
    P = ossos_da_raca(r, pos)
    N, delta = {}, {}
    for i in ordem:
        velho = np.array(nos[i]['translation'], float)
        if i in pai and nos[i]['name'] not in ('AnimalArmature', 'ShibaInu', 'Body'):
            nos[i]['translation'] = (np.linalg.inv(N[pai[i]]) @ np.r_[P[nos[i]['name']], 1])[:3].tolist()
        delta[i] = np.array(nos[i]['translation']) - velho
        N[i] = (N[pai[i]] if i in pai else np.eye(4)) @ matriz(nos[i])

    juntas = [nos[i]['name'] for i in j['skins'][0]['joints']]
    with tempfile.TemporaryDirectory() as t:
        corpo, faces = modelar(r, Path(t))
    partes = {'Main': [(corpo, faces, pesos(corpo, P, juntas))], 'Black': []}
    cab = np.eye(len(juntas))[juntas.index('Head')]
    for sg, l in ((1, '.L'), (-1, '.R')):
        a = orelha(r['orelha'], r.get('orelha_em_pe'))[:, :, [0, 2, 1]] * [sg, 1, 1]
        v, f = tubo_de_aneis(a)
        k = np.r_[np.repeat(np.arange(len(a)), a.shape[1]), 0, len(a) - 1] / (len(a) - 1)
        w = np.zeros((len(v), len(juntas)))
        nomes = ['Head'] + [f'Ear{i}{l}' for i in (1, 2, 3, 4)]
        for m, n in enumerate(nomes): w[:, juntas.index(n)] = np.clip(1 - abs(k * 4 - m), 0, 1)
        partes['Main'].append((v, f, w))
        x, fo, h, ra = r['olho']
        v, f = bola((sg * x, h, fo), ra, (.6, 1, 1))
        partes['Black'].append((v, f, np.tile(cab, (len(v), 1))))
        for t in r.get('tracos', []):
            v, f = traco([(sg * a, b) for a, b in t], corpo, faces)
            partes['Black'].append((v, f, np.tile(cab, (len(v), 1))))
    fo, h, ra = r['nariz']
    v, f = bola((0, h, fo), ra, (1.15, .8, .8))
    partes['Black'].append((v, f, np.tile(cab, (len(v), 1))))

    # arquivo novo: só o que o app usa
    bin_, vistas, acs = bytearray(), [], []
    def por(a, tipo, comp, alvo=None, norm=False, lim=False):
        bin_.extend(b'\0' * (-len(bin_) % 4))
        vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes} | ({'target': alvo} if alvo else {}))
        bin_.extend(a.tobytes())
        ac = {'bufferView': len(vistas) - 1, 'componentType': comp, 'count': len(a), 'type': tipo}
        if norm: ac['normalized'] = True
        if lim: ac |= {'min': np.atleast_1d(a.min(0)).tolist(), 'max': np.atleast_1d(a.max(0)).tolist()}
        acs.append(ac)
        return len(acs) - 1
    prims = []
    for mat, (_, ps) in enumerate(partes.items()):
        v = np.vstack([p[0] for p in ps]); w = np.vstack([p[2] for p in ps])
        base = np.cumsum([0] + [len(p[0]) for p in ps])
        f = np.vstack([p[1] + o for p, o in zip(ps, base)])
        q = np.argsort(-w, axis=1)[:, :4]
        wq = np.take_along_axis(w, q, 1); wq /= wq.sum(1, keepdims=True)
        w8 = np.round(wq * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        q[w8 == 0] = 0
        n4 = np.zeros((len(v), 4), 'i1'); n4[:, :3] = np.round(normais(v, f) * 127)
        i = por(n4, 'VEC3', 5120, 34962, True); vistas[-1]['byteStride'] = 4
        prims.append({'material': mat, 'indices': por(f.astype('u2').ravel(), 'SCALAR', 5123, 34963), 'attributes': {
            'POSITION': por(v.astype('f4'), 'VEC3', 5126, 34962, lim=True), 'NORMAL': i,
            'JOINTS_0': por(q.astype('u1'), 'VEC4', 5121, 34962), 'WEIGHTS_0': por(w8.astype('u1'), 'VEC4', 5121, 34962, True)}})
    inv = np.array([np.linalg.inv(N[i]).T.ravel() for i in j['skins'][0]['joints']], 'f4')
    skin = {'joints': j['skins'][0]['joints'], 'inverseBindMatrices': por(inv, 'MAT4', 5126)}
    anims = []
    for a in j['animations']:
        if a['name'] not in ('Idle', 'Idle_2', 'Walk'): continue
        tempos, ss, cs = {}, [], []
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; alvo = c['target']
            tt = acessor(j, b, s['input']); vv = acessor(j, b, s['output']).astype(float)
            if alvo['path'] == 'translation': vv = vv + delta[alvo['node']]
            chave = tt.tobytes()
            if chave not in tempos: tempos[chave] = por(tt.ravel(), 'SCALAR', 5126, lim=True)
            ss.append({'input': tempos[chave], 'interpolation': 'LINEAR',
                       'output': por(np.round(vv * 32767).astype('i2'), 'VEC4', 5122, norm=True) if alvo['path'] == 'rotation' else por(vv.astype('f4'), 'VEC3', 5126)})
            cs.append({'sampler': len(ss) - 1, 'target': alvo})
        anims.append({'name': a['name'], 'samplers': ss, 'channels': cs})
    nos[-1] = {'name': nome, 'mesh': 0, 'skin': 0}
    bin_.extend(b'\0' * (-len(bin_) % 4))
    doc = {'asset': {'version': '2.0', 'generator': 'rodante scripts/racas.py + sculta'}, 'scene': 0, 'scenes': j['scenes'], 'nodes': nos,
           'meshes': [{'name': nome, 'primitives': prims}], 'materials': [{'name': m} for m in partes], 'skins': [skin], 'animations': anims,
           'buffers': [{'byteLength': len(bin_)}], 'bufferViews': vistas, 'accessors': acs}
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    arq = MODELOS / f'{nome}.glb'
    arq.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    print(f'{nome}: {len(corpo)} vértices no corpo, {arq.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    for nome in sys.argv[1:] or RACAS:
        gravar(nome, RACAS[nome])
