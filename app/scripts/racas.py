"""Gera public/modelos/<raça>.glb: a forma é modelada na Sculta (https://github.com/wrong-nebula/sculta)
e recebe os ossos e as animações do Shiba (shiba.glb), que Cao3D.tsx usa para medir e animar.

Uso: python scripts/racas.py [raça ...]      (precisa de numpy, scipy e do comando `sculta`)

Todas as raças têm a cernelha na mesma altura (H), porque o app escala o cão pelas medidas. Com isso as patas
ficam do tamanho das do Shiba e a passada continua certa; muda onde elas ficam e tudo o mais.
Eixos: x = lado (+ esquerda), f = frente (+ focinho), h = altura. Na Sculta (x, -f, h); no glTF (x, h, f).
Proporções: padrões da FCI (número ao lado de cada raça).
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


def molde(comp, vao, larg, cabeca, orelha, cauda, dobra=.22, pescoco=(.46, .34), grossura=1.1, nariz=.085, olho=.055, **mais):
    """Raça por poucos números. comp, vao e larg em alturas de cernelha; dobra = quanto a barriga sobe até a virilha.
    cabeca: (recuo da nuca em f, topo, crânio, focinho, meia largura do crânio, altura do crânio, meia largura e altura do focinho, degrau).
    orelha: ('caida', início 0-1, altura 0-1, meia largura, comprimento) ou ('em_pe', meia largura, comprimento, ponta).
    cauda: (f a partir da garupa, h, raio)."""
    F, B, b, w = .13 + comp * H / 2, .13 - comp * H / 2, vao * H, larg * H / 2
    a, z = F - .46, B + .55
    m = lambda u: a + (z - a) * u
    tronco = [(F, 1.95, 1.55, .12), (F - .14, 2.18, b + .10, .75 * w), (a, 2.345, b + .01, .95 * w), (m(.2), 2.35, b, w), (m(.5), 2.29, b + .25 * dobra, .98 * w),
              (m(.8), 2.25, b + .7 * dobra, .9 * w), (z, 2.22, b + dobra, .86 * w), (B + .28, 2.08, b + dobra, .74 * w), (B + .1, 1.93, b + dobra + .07, .5 * w), (B, 1.8, b + dobra + .2, .15 * w)]
    df, T, C, M, sw, sh, mw, mh, st = cabeca
    n = F + df
    c, t = n + C, T - st
    cab = [(n, T - .3 * sh, T - .62 * sh, .3 * sw), (n + .1 * C, T - .08 * sh, T - .9 * sh, .78 * sw), (n + .42 * C, T, T - sh, sw), (n + .75 * C, T - .07 * sh, T - .99 * sh, .92 * sw),
           (c, T - .8 * st, min(T - .95 * sh, t - mh), .5 * (sw + mw)), (c + .35 * M, t, t - mh, 1.05 * mw), (c + .85 * M, t - .03, t - mh + .03, .9 * mw), (c + M, t - .12, t - mh + .12, .45 * mw)]
    r0, r1 = pescoco
    p0, p2 = np.array([F - .62, 1.82]), np.array([n + .15 * C, T - .55 * sh])
    p1 = (p0 + p2) / 2 + [.02, -.02]
    if orelha[0] == 'caida':
        _, u, alt, ew, el = orelha
        fe, h0 = n + u * C, T - (1 - alt) * sh
        ore = [(.70 * sw, fe, h0, .5 * ew, .05), (sw + .03, fe + .02, h0 - .12 * el, .85 * ew, .05), (1.06 * sw + .04, fe + .05, h0 - .45 * el, ew, .045),
               (1.04 * sw + .04, fe + .09, h0 - .8 * el, .82 * ew, .04), (sw + .02, fe + .12, h0 - el, .3 * ew, .03)]
    else:
        _, ew, el, ponta = orelha
        fe, h0 = n + .42 * C, T - .16 * sh
        ore = [(.56 * sw, fe, h0, ew, .09), (.63 * sw, fe, h0 + .35 * el, .97 * ew, .08), (.70 * sw, fe + .02, h0 + .72 * el, (.62 + .25 * ponta) * ew, .06), (.72 * sw, fe + .03, h0 + el, (.12 + .4 * ponta) * ew, .03)]
        mais['orelha_em_pe'] = True
    return dict(f_ombro=F - .48, f_quadril=B + .57, grossura=grossura, x_pata=max(0, w - .5) * .45 + (grossura - 1) * .14, tronco=tronco, cabeca=cab, orelha=ore,
                pescoco=[(*p0, max(r0, .8 * w)), (*p1, (r0 + r1) / 2), (*p2, r1)], olho=(None, n + .86 * C, t - .02, olho), nariz=(c + M - .03, t - .06, nariz),
                cauda=[(B + f, h, r) for f, h, r in cauda]) | mais


RABO_ALTO = [(.15, 1.98, .13), (-.12, 2.25, .11), (-.22, 2.65, .09), (-.18, 3.0, .04)]
SOBRE_O_DORSO = [(.15, 2.05, .14), (-.08, 2.35, .18), (0, 2.68, .22), (.28, 2.78, .22), (.5, 2.58, .15), (.56, 2.42, .06)]  # pluma
boca = lambda h, larg, cai: [(0, h), (0, h - .1), (larg * .5, h - .1 - cai * .35), (larg, h - .1 - cai)]

RACAS |= {
    # --- pelo curto
    'basset': molde(1.72, .33, .48, (.12, 3.22, .85, .74, .42, .76, .27, .52, .24), ('caida', .30, .60, .25, 1.25), [(.15, 1.95, .14), (-.2, 2.12, .12), (-.5, 2.5, .09), (-.58, 2.95, .04)], dobra=.12, grossura=1.6, nariz=.1, olho=.05),
    # cotovelo na metade da altura; cabeça dividida ao meio pelo degrau (FCI 161)
    'beagle': molde(1.08, .47, .42, (.02, 3.24, .62, .54, .42, .75, .25, .43, .26), ('caida', .35, .66, .23, .85), RABO_ALTO, grossura=1.2, nariz=.09, olho=.065),
    # quadrado; peito = metade da altura; focinho : crânio = 1 : 2 (FCI 144)
    'boxer': molde(1.0, .5, .42, (.02, 3.36, .64, .32, .45, .84, .36, .58, .27), ('caida', .40, .88, .18, .48), RABO_ALTO, dobra=.3, pescoco=(.46, .33), nariz=.095, olho=.06, tracos=[boca(2.88, .30, .28)]),
    # corpo um pouco mais longo que a altura; peito logo abaixo do cotovelo; cara curta (FCI 101)
    'bulldog-frances': molde(1.05, .42, .62, (-.42, 3.36, .72, .17, .60, 1.0, .42, .56, .36), ('em_pe', .20, .50, 1), [(.12, 1.92, .13), (-.06, 1.82, .09), (-.12, 1.72, .04)], dobra=.25, pescoco=(.60, .50), grossura=1.5, nariz=.11, olho=.10,
                             tracos=[boca(2.80, .38, .30), [(0, 3.10), (.14, 3.13), (.27, 3.08)]]),
    # focinho e crânio iguais; cauda até o jarrete, sem gancho (FCI 111)
    'golden': molde(1.1, .45, .50, (.03, 3.24, .64, .56, .44, .78, .26, .46, .27), ('caida', .36, .76, .22, .58), [(.12, 1.98, .13), (-.25, 1.86, .21), (-.65, 1.66, .27), (-1.0, 1.52, .19), (-1.2, 1.5, .04)], pescoco=(.60, .47), grossura=1.25, nariz=.095),
    # cauda de lontra: muito grossa na base, sem franja (FCI 122)
    'labrador': molde(1.1, .46, .48, (.03, 3.22, .64, .52, .46, .78, .28, .46, .25), ('caida', .34, .80, .19, .48), [(.12, 1.98, .19), (-.25, 1.88, .165), (-.7, 1.75, .115), (-1.05, 1.68, .04)], pescoco=(.50, .38), grossura=1.25, nariz=.095),
    # corpo até 15% mais longo; peito 50% da altura; focinho : crânio = 1 : 1,5 (FCI 147)
    'rottweiler': molde(1.13, .49, .60, (.0, 3.32, .74, .48, .55, .90, .34, .54, .27), ('caida', .38, .90, .19, .46), [(.12, 1.99, .15), (-.25, 1.97, .13), (-.65, 1.92, .10), (-1.0, 1.95, .04)], dobra=.12, pescoco=(.64, .52), grossura=1.5, nariz=.1, tracos=[boca(2.90, .26, .16)]),
    # --- pelo longo (aparado: pelo até o chão esconderia as patas e a cadeira)
    # crânio e focinho iguais; corpo pouco mais longo que a altura; cauda baixa com a ponta para cima (FCI 297)
    'border': molde(1.12, .46, .50, (.02, 3.22, .60, .52, .41, .74, .21, .38, .24), ('em_pe', .16, .40, .3), [(.1, 1.9, .14), (-.15, 1.55, .19), (-.3, 1.1, .22), (-.55, .8, .18), (-.85, .85, .05)], pescoco=(.64, .52), grossura=1.2, nariz=.085),
    # da cernelha à cauda = altura; focinho quadrado; orelha baixa que chega ao nariz (FCI 5)
    'cocker': molde(1.15, .43, .47, (.0, 3.30, .60, .52, .43, .80, .27, .48, .28), ('caida', .34, .58, .28, .98), [(.12, 2.0, .13), (-.2, 2.0, .15), (-.55, 1.98, .14), (-.85, 1.95, .05)], dobra=.15, pescoco=(.48, .36), grossura=1.5, nariz=.095, olho=.07),
    # focinho : crânio = 3 : 5; orelha em pé, ponta arredondada (FCI 39)
    'corgi': molde(1.42, .35, .55, (.0, 3.30, .74, .45, .50, .84, .22, .40, .30), ('em_pe', .22, .55, .55), [(.12, 1.98, .15), (-.2, 1.82, .22), (-.55, 1.6, .22), (-.85, 1.45, .06)], dobra=.12, pescoco=(.62, .50), grossura=1.4, nariz=.085, olho=.065),
    # mais longo que alto; focinho = 1/3 da cabeça; cauda sobre o dorso (FCI 227)
    'lhasa': molde(1.2, .41, .55, (-.22, 3.32, .70, .34, .52, .86, .30, .46, .28), ('caida', .36, .80, .27, .95), SOBRE_O_DORSO, dobra=.08, pescoco=(.56, .46), grossura=1.75, nariz=.09, olho=.07,
                   tufos=[(.17, .92, 2.72, (.20, .24, .16)), (0, .86, 2.52, (.20, .24, .16))]),
    # cabeça larga e redonda, focinho muito curto; cauda na altura do crânio (FCI 208)
    'shih-tzu': molde(1.18, .41, .56, (-.36, 3.38, .74, .20, .60, 1.0, .36, .48, .38), ('caida', .36, .78, .28, .95), [(f, h + .15, r) for f, h, r in SOBRE_O_DORSO], dobra=.08, pescoco=(.58, .48), grossura=1.75, nariz=.09, olho=.10,
                      tufos=[(.20, .88, 2.76, (.22, .20, .16)), (0, .82, 2.55, (.24, .20, .18)), (0, .30, 3.42, (.16, .18, .18))]),
    # corpo compacto, dorso reto; cabeça pequena; orelha em V em pé (FCI 86)
    'yorkshire': molde(1.05, .40, .52, (-.20, 3.30, .62, .32, .50, .88, .26, .42, .28), ('em_pe', .15, .36, .1), [(.12, 2.02, .13), (-.10, 2.25, .19), (-.20, 2.55, .20), (-.12, 2.82, .07)], dobra=.08, pescoco=(.54, .46), grossura=1.7, nariz=.085, olho=.085,
                       tufos=[(.17, .84, 2.74, (.18, .22, .19)), (0, .74, 2.52, (.20, .24, .22)), (.43, .42, 2.62, (.12, .24, .42)), (0, .36, 3.34, (.13, .17, .15))]),
}

_rng = np.random.default_rng(7)
MANCHAS = [(f + .13 * (k % 2) + _rng.uniform(-.05, .05), h + _rng.uniform(-.06, .06), _rng.uniform(.05, .10))
           for k, h in enumerate((1.45, 1.68, 1.9, 2.1)) for f in np.arange(-.95 if h > 1.6 else -.8, .95, .3)]

RACAS |= {
    # --- pelo curto
    # quase quadrado; crânio de maçã; orelha grande e aberta (FCI 218)
    'chihuahua': molde(1.06, .5, .42, (-.18, 3.36, .66, .28, .48, .88, .19, .33, .42), ('em_pe', .24, .60, .35), RABO_ALTO, pescoco=(.42, .31), grossura=1.0, nariz=.08, olho=.10),
    # quadrado; cabeça = metade da linha de cima (FCI 185)
    'pinscher': molde(1.0, .5, .39, (.0, 3.28, .56, .48, .35, .64, .19, .31, .20), ('em_pe', .15, .42, .15), RABO_ALTO, dobra=.3, pescoco=(.42, .29), grossura=1.0, nariz=.08, olho=.065),
    # largo e baixo; cara muito curta; orelha em rosa; cauda baixa e curta (FCI 149)
    'bulldog-ingles': molde(1.12, .36, .76, (-.44, 3.22, .80, .20, .70, 1.08, .52, .66, .40), ('caida', .34, .92, .15, .30), [(.12, 1.88, .13), (-.06, 1.72, .09), (-.10, 1.58, .04)], dobra=.18, pescoco=(.72, .62), grossura=1.8, nariz=.12, olho=.085,
                            tracos=[boca(2.62, .46, .34), [(0, 2.95), (.18, 2.99), (.34, 2.92)]]),
    # crânio largo; orelha curta e alta; cauda baixa, afinando (FCI 286)
    'pit-bull': molde(1.05, .46, .58, (-.02, 3.28, .70, .42, .54, .84, .34, .50, .24), ('caida', .40, .94, .16, .30), [(.12, 1.9, .12), (-.15, 1.62, .10), (-.42, 1.28, .075), (-.62, 1.1, .03)], pescoco=(.60, .50), grossura=1.4, nariz=.1, olho=.06, tracos=[boca(2.86, .28, .14)]),
    # até 5% mais longo que alto; pescoço longo; degrau leve; orelha natural (FCI 143)
    'dobermann': molde(1.03, .5, .43, (.04, 3.36, .62, .62, .37, .68, .22, .38, .15), ('caida', .38, .84, .19, .50), [(.15, 1.98, .12), (-.2, 2.08, .10), (-.6, 2.32, .07), (-.88, 2.62, .03)], dobra=.34, pescoco=(.47, .33), grossura=1.15, nariz=.09),
    # comprimento : altura = 10 : 9; cotovelo a 50%; crânio = focinho (FCI 153)
    'dalmata': molde(1.11, .5, .43, (.02, 3.26, .60, .56, .40, .72, .24, .41, .20), ('caida', .36, .86, .20, .54), [(.12, 1.97, .12), (-.25, 1.86, .10), (-.7, 1.82, .07), (-1.05, 1.98, .03)], dobra=.28, pescoco=(.47, .34), grossura=1.15, nariz=.09, manchas=MANCHAS),
    # mais longo que alto; peito = metade da altura; orelha em botão (FCI 345)
    'jack-russell': molde(1.14, .5, .44, (.0, 3.22, .60, .48, .39, .70, .23, .38, .18), ('caida', .44, .88, .18, .36), RABO_ALTO, dobra=.16, pescoco=(.46, .34), grossura=1.15, nariz=.085, olho=.065),
    # quadrado; orelha semi-ereta com a ponta caída; cauda alegre (FCI 341)
    'fox-paulistinha': molde(1.0, .52, .38, (.02, 3.32, .58, .48, .36, .62, .19, .31, .17), ('caida', .46, 1.0, .16, .28), [(.15, 1.98, .10), (-.1, 2.2, .08), (-.27, 2.52, .06), (-.27, 2.85, .03)], dobra=.32, pescoco=(.41, .29), grossura=1.0, nariz=.08, olho=.065),
    # quadrado; focinho mais curto que largo; orelha em pé; cauda curta e baixa (FCI 140)
    'boston': molde(1.0, .48, .47, (-.32, 3.40, .68, .19, .50, .88, .37, .50, .38), ('em_pe', .17, .44, .2), [(.12, 1.9, .11), (-.04, 1.8, .08), (-.1, 1.7, .03)], dobra=.3, pescoco=(.47, .36), grossura=1.1, nariz=.095, olho=.11, tracos=[boca(2.86, .31, .2)]),
    # quadrado; focinho = metade da cabeça; cauda até o jarrete (FCI 15)
    'malinois': molde(1.0, .5, .43, (.03, 3.30, .57, .57, .37, .68, .19, .35, .17), ('em_pe', .15, .50, .1), [(.1, 1.92, .13), (-.14, 1.6, .15), (-.28, 1.2, .15), (-.46, .9, .10), (-.68, .85, .04)], dobra=.3, pescoco=(.52, .39), grossura=1.12, nariz=.085),
    # comprimento : altura = 10 : 9; crânio largo; cauda até o jarrete (FCI 287)
    'heeler': molde(1.12, .47, .53, (.0, 3.20, .66, .44, .47, .78, .26, .42, .20), ('em_pe', .16, .38, .15), [(.1, 1.92, .14), (-.2, 1.6, .16), (-.42, 1.2, .15), (-.62, .95, .05)], dobra=.15, pescoco=(.60, .49), grossura=1.3, nariz=.09),
    # --- pelo longo (aparado)
    # altura : comprimento = 10 : 11; cauda grossa enrolada sobre o dorso (FCI 255)
    'akita': molde(1.1, .5, .58, (-.02, 3.30, .72, .47, .56, .88, .30, .47, .24), ('em_pe', .18, .40, .2), [(.15, 2.05, .17), (-.15, 2.35, .20), (-.05, 2.72, .21), (.25, 2.80, .20), (.38, 2.52, .14), (.24, 2.36, .06)], dobra=.18, pescoco=(.68, .56), grossura=1.45, nariz=.1),
    # focinho = crânio; cauda de raposa em foice (FCI 270)
    'husky': molde(1.07, .5, .49, (.02, 3.24, .60, .55, .43, .75, .215, .37, .23), ('em_pe', .15, .38, .25), [(.12, 2.02, .14), (-.2, 2.2, .18), (-.36, 2.55, .21), (-.2, 2.9, .18), (.05, 3.0, .06)], pescoco=(.60, .48), grossura=1.25, nariz=.09),
    # altura : comprimento = 9 : 10; peito = metade da altura; cauda peluda caída (FCI 45)
    'bernese': molde(1.11, .47, .59, (.0, 3.28, .68, .50, .52, .85, .30, .50, .27), ('caida', .36, .86, .24, .58), [(.1, 1.95, .16), (-.2, 1.6, .22), (-.38, 1.15, .24), (-.5, .75, .17), (-.6, .55, .05)], dobra=.12, pescoco=(.68, .56), grossura=1.5, nariz=.105),
    # focinho = 9/10 do crânio; cotovelo a 5/9 da altura (FCI 172)
    'poodle': molde(1.05, .5, .46, (.04, 3.24, .60, .54, .39, .70, .18, .32, .20), ('caida', .36, .60, .27, .85), [(.15, 2.0, .10), (-.04, 2.38, .08), (-.1, 2.66, .10), (-.13, 2.86, .22), (-.14, 3.08, .22), (-.14, 3.26, .08)], dobra=.18, pescoco=(.47, .36), grossura=1.4, nariz=.08, olho=.065,
                    tufos=[(0, .24, 3.24, (.40, .34, .34))]),
    # corpo 1/3 mais longo que alto; focinho = 4/11 da cabeça; cauda em arco sobre a garupa (FCI 65)
    'maltes': molde(1.32, .40, .52, (-.14, 3.30, .66, .36, .48, .82, .24, .38, .28), ('caida', .36, .82, .25, .88), SOBRE_O_DORSO, dobra=.08, pescoco=(.52, .42), grossura=1.6, nariz=.085, olho=.085,
                    tufos=[(.13, .90, 2.74, (.15, .18, .13)), (0, .28, 3.32, (.20, .22, .14))]),
    # quadrado; focinho : crânio = 2 : 3; juba e cauda cheia sobre o dorso (FCI 97)
    'spitz': molde(1.0, .40, .68, (-.10, 3.30, .58, .36, .44, .74, .175, .29, .27), ('em_pe', .15, .46, .1), [(.2, 2.05, .18), (0, 2.38, .26), (.1, 2.72, .30), (.4, 2.80, .28), (.62, 2.62, .12)], dobra=.08, pescoco=(.74, .54), grossura=1.3, nariz=.08, olho=.08),
    # quadrado; cabeça retangular com barba e sobrancelha (FCI 183)
    'schnauzer': molde(1.0, .46, .47, (.0, 3.26, .62, .52, .39, .72, .26, .46, .17), ('caida', .42, .94, .17, .36), RABO_ALTO, dobra=.14, pescoco=(.47, .36), grossura=1.5, nariz=.09, olho=.06,
                       tufos=[(.13, .90, 2.70, (.19, .28, .20)), (0, .98, 2.52, (.18, .20, .22)), (.18, .60, 3.14, (.10, .15, .07))]),
    # dorso reto; focinho afinando; orelha pequena em ponta; cauda reta para cima (FCI 85)
    'westie': molde(1.1, .42, .53, (-.12, 3.28, .62, .34, .50, .88, .25, .40, .30), ('em_pe', .12, .28, .1), [(.12, 2.0, .15), (-.02, 2.3, .13), (-.08, 2.6, .10), (-.1, 2.88, .04)], dobra=.08, pescoco=(.56, .47), grossura=1.6, nariz=.09, olho=.08,
                    tufos=[(.36, .40, 2.80, (.22, .26, .32)), (0, .78, 2.60, (.24, .22, .18))]),
    # crânio : focinho = 3 : 2; peito = altura do cotovelo; cabeça em pompom (FCI 215)
    'bichon': molde(1.12, .43, .56, (-.14, 3.26, .66, .34, .48, .82, .26, .40, .28), ('caida', .36, .80, .20, .55), SOBRE_O_DORSO, dobra=.08, pescoco=(.56, .46), grossura=1.7, nariz=.09, olho=.085,
                    tufos=[(0, .20, 3.06, (.66, .40, .58)), (.13, .84, 2.70, (.18, .18, .15))]),
    # focinho curto; orelha longa, inserida no alto; cauda no nível do dorso (FCI 136)
    'cavalier': molde(1.08, .45, .47, (-.10, 3.28, .64, .34, .47, .82, .27, .42, .34), ('caida', .34, .82, .30, 1.02), [(.12, 2.0, .13), (-.2, 2.05, .16), (-.55, 2.12, .17), (-.88, 2.2, .05)], dobra=.14, pescoco=(.48, .37), grossura=1.3, nariz=.09, olho=.10),
    # pernas curtas; cara chata e larga; juba; orelha na altura do crânio (FCI 207)
    'pequines': molde(1.3, .29, .66, (-.40, 3.16, .72, .11, .66, .94, .44, .46, .38), ('caida', .36, .86, .30, .92), SOBRE_O_DORSO, dobra=.06, pescoco=(.78, .68), grossura=1.7, nariz=.1, olho=.11,
                      tracos=[boca(2.62, .30, .1), [(0, 2.92), (.16, 2.94), (.30, 2.84)]]),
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
        '_frente = _pescoco | smooth_add(_cabeca, 0.10, 0.03)\n'
        '_a = _tronco | smooth_add(_frente, 0.22, 0.03)\n'
        '_b = _a' + ''.join(f' | smooth_add({q}, 0.14, 0.03)' for q in ('_pf', '_pf | mirror(x)', '_pt', '_pt | mirror(x)')) + '\n'
        'corpo = _b | smooth_add(_cauda, 0.08, 0.03) | decimate(faces=5000)\n'
    )
    (pasta / 'cao.sculta').write_text(script)
    saida = pasta / 'cao.glb'
    ok = subprocess.run(['sculta', 'eval', '--strict', '--out', str(saida), str(pasta / 'cao.sculta')], capture_output=True, text=True)
    if ok.returncode: sys.exit(ok.stdout + ok.stderr)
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


def bola(c, raio, achata=(1, 1, 1), n=10, m=7):
    a = np.array([[[np.sin(t) * np.cos(p), np.cos(t), np.sin(t) * np.sin(p)] for p in np.arange(n) * 2 * np.pi / n] for t in np.linspace(.15, np.pi - .15, m)])
    return tubo_de_aneis(np.array(c) + a * raio * np.array(achata))


def superficie(v, f, eixo, p, q):
    """Maior coordenada da malha no `eixo` (0 = lado, 2 = frente) sobre o ponto (p, q) dos outros dois."""
    i, j = [k for k in range(3) if k != eixo]
    a, b, c = (v[f[:, k]] for k in range(3))
    det = (b[:, j] - c[:, j]) * (a[:, i] - c[:, i]) + (c[:, i] - b[:, i]) * (a[:, j] - c[:, j])
    det[abs(det) < 1e-12] = np.inf
    l1 = ((b[:, j] - c[:, j]) * (p - c[:, i]) + (c[:, i] - b[:, i]) * (q - c[:, j])) / det
    l2 = ((c[:, j] - a[:, j]) * (p - c[:, i]) + (a[:, i] - c[:, i]) * (q - c[:, j])) / det
    ok = (l1 >= -1e-6) & (l2 >= -1e-6) & (l1 + l2 <= 1 + 1e-6) & np.isfinite(det)
    return (l1 * a[:, eixo] + l2 * b[:, eixo] + (1 - l1 - l2) * c[:, eixo])[ok].max()


def traco(pts, v, f, raio=.016, n=14):
    """Linha preta sobre o rosto: cada (x, h) vai para o ponto mais à frente da malha."""
    p = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    aneis = np.array([(x, h, superficie(v, f, 2, x, h)) for x, h in PchipInterpolator(s, p)(np.linspace(0, s[-1], n))])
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
        if x is None: x = superficie(corpo, faces, 0, h, fo) - .15 * ra
        for tx, tf, th, eixos in r.get('tufos', []):  # bigode, barba, topete: f a partir da nuca
            if tx or sg > 0:
                v, f = bola((sg * tx, th, r['cabeca'][0][0] + tf), 1, (eixos[0], eixos[2], eixos[1]), 14)
                partes['Main'].append((v, f, np.tile(cab, (len(v), 1))))
        v, f = bola((sg * x, h, fo), ra, (.6, 1, 1))
        partes['Black'].append((v, f, np.tile(cab, (len(v), 1))))
        for t in r.get('tracos', []):
            v, f = traco([(sg * a, b) for a, b in t], corpo, faces)
            partes['Black'].append((v, f, np.tile(cab, (len(v), 1))))
    for k, (fo, h, ra) in enumerate(r.get('manchas', [])):  # discos rentes ao corpo, um lado de cada vez
        for sg in (1, -1):
            f2 = fo + sg * .05 * (k % 3 - 1)
            v, f = bola((sg * (superficie(corpo, faces, 0, h, f2) - .012), h, f2), ra, (.25, 1, 1), 8, 4)
            partes['Black'].append((v, f, pesos(v, P, juntas)))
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
    # as mesmas contas de medir() em Cao3D.tsx, para o `prop` de src/data/racas.ts
    zo, zq = P['FrontShoulder.L'][2], P['BackLeg.L'][2]
    tr = corpo[(corpo[:, 2] >= zq) & (corpo[:, 2] <= zo)]
    u, lg = (zo - tr[:, 2]) / (zo - zq), np.ptp(tr[:, 0])
    fundo = lambda a, b: tr[(abs(tr[:, 0]) < .08 * lg) & (u > a) & (u < b), 1].min()
    costas = tr[(u >= .35) & (u <= .7), 1].max()
    print('  prop:', [round(float(q / costas), 2) for q in (fundo(.7, .9), fundo(.1, .3), zo - zq, lg)])
    print(f'{nome}: {len(corpo)} vértices no corpo, {arq.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    for nome in sys.argv[1:] or RACAS:
        gravar(nome, RACAS[nome])
