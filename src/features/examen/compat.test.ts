// Données créées avec la version 10.7.1 : elles doivent toujours s'ouvrir.
import { describe, expect, it } from 'vitest';
import { deverrouiller, ouvrirCode, type Examinateur } from './identite';
import { dechiffrer, PBKDF2_ITERATIONS } from '../../storage/crypto';

const FIXE = {
  "code": "ABCDEFGHJKLMNPQR",
  "salle": "ll3ycE6euT_3k7EFNUi04g",
  "message": {
    "v": 1,
    "iv": "wFde2GJezRNPkF9K",
    "ct": "KTMSMpndRs8zMGstIFZVsajQzAFPN09IJw=="
  },
  "examinateur": {
    "nom": "Essai",
    "fonction": "Test",
    "mail": "essai@example.org",
    "pub": "BDPAbriejpMyVoSm4L8EdyeQEws4eLsAoQYHeL1c60onmC0L-Tip_Jp7UYOavQh-OzEwBsSBWDSP9waHvkhNmA8",
    "sel": "2DS1SSBSPHrHczOEhJ1m0Q==",
    "coffre": {
      "v": 1,
      "iv": "OhXFcQUQkkylGfJZ",
      "ct": "CvZIp4YUuZ3PAj7FoCG4mISjPRIaTxL8+V997ABH7RwudF/CIGR2NBd4BLy485hMHZye2kD8+mbgnPl2WToTIDn9c5MYMZaHlXfxp1BUJGUlVY1i+/jA1yVrNSsdugpuEcyPzaxmNI6zk3byp1/8cS+FlUu1o6zhWHxEbQ1PUInpaJZoAgYYODQ8Ux1YLB1fIyi360XTvx/il0ANM8eJ1icAMctyFEbHFe4cCwjn4QBW+99fAqDI+mNCBN164CDe7zpSP+GV6V81KGS2zKBlapyFfd/0PhZV91dX4HI6"
    },
    "creeLe": "2026-12-30T00:00:00.000Z"
  }
};

describe('examens créés avant la version 10.7.2', () => {
  it('même salle et même clé pour un ancien code', async () => { const o = await ouvrirCode(FIXE.code); expect(o.salle).toBe(FIXE.salle); expect(await dechiffrer<string>(o.cle, FIXE.message as never)).toBe('bonjour'); });
  it('l’ancien coffre de l’examinateur s’ouvre avec son mot de passe, et pas avec un autre', async () => {
    expect((await deverrouiller(FIXE.examinateur as Examinateur, 'motdepasse-essai-1'))?.kty).toBe('EC'); expect(await deverrouiller(FIXE.examinateur as Examinateur, 'autre')).toBeNull();
  });
  it('les nouveaux codes d’accès utilisent 600 000 tours', () => { expect(PBKDF2_ITERATIONS).toBe(600_000); });
});
