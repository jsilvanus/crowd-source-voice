import { readMediaConfig } from '../config.js';

const FLEET_ENV = {
  WORK_BACKEND: 'fleet',
  FLEET_URL: 'https://fleet.example.invalid',
  FLEET_CLIENT_ID: 'cs-app',
  FLEET_CLIENT_SECRET: 'not-a-real-secret',
  FLEET_REQUIRES: 'region:eu,site:parish'
};

describe('readMediaConfig', () => {
  test('defaults to local, which needs nothing else', () => {
    const cfg = readMediaConfig({});
    expect(cfg.backend).toBe('local');
  });

  test('rejects an unknown backend', () => {
    expect(() => readMediaConfig({ WORK_BACKEND: 'cloud' })).toThrow(/WORK_BACKEND must be one of/);
  });

  test('fleet mode reads the placement requirements as a list', () => {
    const cfg = readMediaConfig(FLEET_ENV);
    expect(cfg.backend).toBe('fleet');
    expect(cfg.requires).toEqual(['region:eu', 'site:parish']);
    expect(cfg.uploadsCapability).toBe('mount:/uploads');
  });

  test('fleet mode fails closed without FLEET_REQUIRES', () => {
    const env = { ...FLEET_ENV };
    delete env.FLEET_REQUIRES;
    expect(() => readMediaConfig(env)).toThrow(/FLEET_REQUIRES/);
  });

  test('fleet mode names every missing variable', () => {
    expect(() => readMediaConfig({ WORK_BACKEND: 'fleet' })).toThrow(/FLEET_URL, FLEET_CLIENT_ID, FLEET_CLIENT_SECRET/);
  });
});
