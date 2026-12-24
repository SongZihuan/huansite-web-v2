import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import config from '@huansite/config' with { type: 'json' };
import {
  buildPosthogConfig,
  createDwellTracker,
  createOfficeAnalytics,
  isOfficeAnalyticsEnabled,
  menuLinkId,
  OFFICE_QUEUE_LIMIT,
  type OfficeCaptureClient,
  officeLoadMs,
  POSTHOG_PROXY_PATH,
  POSTHOG_UI_HOST,
} from './office-analytics.ts';
import { siteIdentity } from './site-identity.ts';

type Captured = {
  event: string;
  properties: Record<string, unknown>;
  timestamp: Date;
};

function setup(
  hostname: string,
  options: { failLoad?: boolean; port?: string } = {},
) {
  let clock = 1_000;
  const captured: Captured[] = [];
  const scheduled: Array<() => void> = [];
  let loads = 0;
  const client: OfficeCaptureClient = {
    capture: (event, properties, timestamp) =>
      captured.push({ event, properties, timestamp }),
  };
  const analytics = createOfficeAnalytics({
    token: 'phc_test',
    hostname,
    port: options.port,
    load: async () => {
      loads += 1;
      if (options.failLoad) throw new Error('load failed');
      return client;
    },
    schedule: (run) => scheduled.push(run),
    now: () => new Date(clock++),
  });
  const flush = async () => {
    for (const run of scheduled.splice(0)) run();
    await Promise.resolve();
    await Promise.resolve();
  };
  return { analytics, captured, flush, loads: () => loads };
}

describe('isOfficeAnalyticsEnabled', () => {
  test('song-zh.com 且有 token 时为 true', () => {
    assert.equal(isOfficeAnalyticsEnabled('song-zh.com', 'phc_x'), true);
  });

  test('生产域名带端口时为 false', () => {
    assert.equal(
      isOfficeAnalyticsEnabled('song-zh.com', 'phc_x', '8799'),
      false,
    );
    assert.equal(
      isOfficeAnalyticsEnabled('www.song-zh.com', 'phc_x', '8799'),
      false,
    );
  });

  test('预览域名为 false', () => {
    assert.equal(
      isOfficeAnalyticsEnabled(
        'pr-1-huansite-web-v2.songzihuan.workers.dev',
        'phc_x',
      ),
      false,
    );
  });

  test('没有 token 时为 false', () => {
    assert.equal(isOfficeAnalyticsEnabled('song-zh.com', ''), false);
  });

  test('预渲染（主机名为空）为 false', () => {
    assert.equal(isOfficeAnalyticsEnabled('', 'phc_x'), false);
  });
});

describe('站点配置', () => {
  test('config.json 里的 PostHog token 以 phc_ 开头', () => {
    assert.equal(config.site.posthogKey.startsWith('phc_'), true);
  });
});

describe('buildPosthogConfig', () => {
  const posthogConfig = buildPosthogConfig('https://song-zh.com');

  test('api_host 是同域 /hz，不指向 posthog.com', () => {
    assert.equal(posthogConfig.api_host, 'https://song-zh.com/hz');
    assert.equal(POSTHOG_PROXY_PATH, '/hz');
  });

  test('ui_host 是 US 控制台', () => {
    assert.equal(posthogConfig.ui_host, POSTHOG_UI_HOST);
    assert.equal(POSTHOG_UI_HOST, 'https://us.posthog.com');
  });

  test('autocapture 为 false', () => {
    assert.equal(posthogConfig.autocapture, false);
  });

  test('关闭自动 pageview，开启自动 pageleave', () => {
    assert.equal(posthogConfig.capture_pageview, false);
    assert.equal(posthogConfig.capture_pageleave, true);
  });

  test('session replay、热图、死点击关闭，且 person_profiles 为 identified_only', () => {
    assert.equal(posthogConfig.disable_session_recording, true);
    assert.equal(posthogConfig.capture_heatmaps, false);
    assert.equal(posthogConfig.capture_dead_clicks, false);
    assert.equal(posthogConfig.person_profiles, 'identified_only');
  });

  test('不请求 feature flag，不从外部加载脚本', () => {
    assert.equal(posthogConfig.advanced_disable_flags, true);
    assert.equal(posthogConfig.disable_external_dependency_loading, true);
  });

  test('存储用 Cookie 加 localStorage', () => {
    assert.equal(posthogConfig.persistence, 'localStorage+cookie');
  });

  test('传入 bootstrapDistinctId 时以匿名态衔接访客标识', () => {
    const bootstrapped = buildPosthogConfig('https://song-zh.com', {
      bootstrapDistinctId: 'anon-123',
    });
    assert.deepEqual(bootstrapped.bootstrap, {
      distinctID: 'anon-123',
      isIdentifiedID: false,
    });
  });
});

describe('createOfficeAnalytics', () => {
  test('预览域名上 enabled 为 false，start 不加载 SDK', async () => {
    const { analytics, flush, loads } = setup(
      'pr-1-huansite-web-v2.songzihuan.workers.dev',
    );
    analytics.start();
    await flush();
    assert.equal(analytics.enabled, false);
    assert.equal(loads(), 0);
  });

  test('预览域名上 track 不上报', async () => {
    const { analytics, captured, flush } = setup('localhost');
    analytics.track('office_3d_ready', { load_ms: 1 });
    analytics.start();
    await flush();
    assert.equal(captured.length, 0);
  });

  test('生产域名带端口时不加载 PostHog 或上报事件', async () => {
    const { analytics, captured, flush, loads } = setup('song-zh.com', {
      port: '8799',
    });
    analytics.track('office_3d_ready', { load_ms: 1 });
    analytics.start();
    await flush();
    assert.equal(analytics.enabled, false);
    assert.equal(loads(), 0);
    assert.equal(captured.length, 0);
  });

  test('start 之前 track 的事件在 SDK 就绪后补发', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.track('office_3d_ready', { load_ms: 1200 });
    assert.equal(captured.length, 0);
    analytics.start();
    await flush();
    assert.equal(captured[0]?.event, 'office_3d_ready');
    assert.deepEqual(captured[0]?.properties, { load_ms: 1200 });
  });

  test('暂存的事件带上 track 当时的时间，不是 SDK 就绪的时间', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.track('office_3d_ready', { load_ms: 1 });
    analytics.track('office_3d_ready', { load_ms: 2 });
    analytics.start();
    await flush();
    assert.equal(captured[0]?.timestamp.getTime(), 1000);
    assert.equal(captured[1]?.timestamp.getTime(), 1001);
  });

  test('start 只调度一次加载', async () => {
    const { analytics, flush, loads } = setup('song-zh.com');
    analytics.start();
    analytics.start();
    await flush();
    assert.equal(loads(), 1);
  });

  test('传入发生时刻时，事件用发生时刻而不是调用时刻', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.track('office_3d_ready', { load_ms: 1 }, new Date(500));
    analytics.start();
    await flush();
    assert.equal(captured[0]?.timestamp.getTime(), 500);
  });

  test('SDK 就绪后 track 直接上报', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.start();
    await flush();
    analytics.track('office_coffee_poured', { cups: 2 });
    assert.equal(captured[0]?.event, 'office_coffee_poured');
  });

  test('事件带上 track 当时的公共属性', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.setContext({ office_stage: 'desk', input_type: 'touch' });
    analytics.track('office_desk_portal', {});
    analytics.setContext({ office_stage: 'office' });
    analytics.start();
    await flush();
    assert.equal(captured[0]?.properties.office_stage, 'desk');
    assert.equal(captured[0]?.properties.input_type, 'touch');
  });

  test('事件自带的属性优先于公共属性', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.setContext({ office_stage: 'desk' });
    analytics.start();
    await flush();
    analytics.track('office_stage_entered', {
      stage: 'office',
      from_stage: 'desk',
      entry: 'in_app',
    });
    assert.equal(captured[0]?.properties.stage, 'office');
  });

  test('暂存超过上限时丢最早的事件', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    for (let i = 0; i < OFFICE_QUEUE_LIMIT + 5; i += 1) {
      analytics.track('office_coffee_poured', { cups: i });
    }
    analytics.start();
    await flush();
    assert.equal(captured.length, OFFICE_QUEUE_LIMIT);
    assert.equal(captured[0]?.properties.cups, 5);
  });

  test('SDK 加载失败后不抛错，再次 start 可重新加载并恢复上报', async () => {
    let fail = true;
    const captured: Captured[] = [];
    const scheduled: Array<() => void> = [];
    let loads = 0;
    const analytics = createOfficeAnalytics({
      token: 'phc_test',
      hostname: 'song-zh.com',
      load: async () => {
        loads += 1;
        if (fail) throw new Error('load failed');
        return {
          capture: (event, properties, timestamp) =>
            captured.push({ event, properties, timestamp }),
        };
      },
      schedule: (run) => scheduled.push(run),
    });
    const flush = async () => {
      for (const run of scheduled.splice(0)) run();
      await Promise.resolve();
      await Promise.resolve();
    };

    analytics.track('office_3d_ready', { load_ms: 1 });
    analytics.start();
    await flush();
    assert.equal(loads, 1);
    assert.equal(captured.length, 0);

    fail = false;
    analytics.start();
    await flush();
    assert.equal(loads, 2);
    analytics.track('office_coffee_poured', { cups: 1 });
    assert.equal(captured.length, 1);
    assert.equal(captured[0]?.event, 'office_coffee_poured');
  });
});

describe('setContext 清除公共属性', () => {
  test('值为 undefined 的键不再出现在后续事件里', async () => {
    const { analytics, captured, flush } = setup('song-zh.com');
    analytics.setContext({ control_mode: 'fixed', render_mode: '3d' });
    analytics.setContext({ control_mode: undefined, render_mode: undefined });
    analytics.start();
    await flush();
    analytics.track('office_coffee_poured', { cups: 1 });
    assert.equal('control_mode' in (captured[0]?.properties ?? {}), false);
    assert.equal('render_mode' in (captured[0]?.properties ?? {}), false);
  });
});

describe('createDwellTracker', () => {
  test('离开阶段时返回在该阶段的可见毫秒数', () => {
    let t = 1000;
    const tracker = createDwellTracker(() => t);
    tracker.enter('desk', true);
    t = 4200;
    assert.deepEqual(tracker.enter('office', true), {
      stage: 'desk',
      dwell_ms: 3200,
    });
  });

  test('页面隐藏期间不计时，重新可见后另起一段', () => {
    let t = 0;
    const tracker = createDwellTracker(() => t);
    tracker.enter('office', true);
    t = 1000;
    assert.deepEqual(tracker.hide(), { stage: 'office', dwell_ms: 1000 });
    t = 60_000;
    tracker.show();
    t = 60_500;
    assert.deepEqual(tracker.enter('chat', true), {
      stage: 'office',
      dwell_ms: 500,
    });
  });

  test('隐藏状态下切阶段，上一阶段不再追加时长', () => {
    let t = 0;
    const tracker = createDwellTracker(() => t);
    tracker.enter('office', true);
    t = 800;
    tracker.hide();
    t = 5000;
    assert.equal(tracker.enter('chat', false), null);
  });

  test('第一次进入时没有上一阶段', () => {
    const tracker = createDwellTracker(() => 0);
    assert.equal(tracker.enter('desk', true), null);
  });
});

describe('officeLoadMs', () => {
  test('直接打开 /office 的第一次进入，从导航开始算', () => {
    assert.equal(
      officeLoadMs({ now: 2400, mountedAt: 900, directLoad: true }),
      2400,
    );
  });

  test('站内跳转进来，从布局挂载时算', () => {
    assert.equal(
      officeLoadMs({ now: 62_400, mountedAt: 60_000, directLoad: false }),
      2400,
    );
  });
});

describe('menuLinkId', () => {
  const origin = 'https://song-zh.com';

  test('站内链接返回路径', () => {
    assert.equal(menuLinkId('/office/projects', origin), '/office/projects');
  });

  test('官网首页返回 /', () => {
    assert.equal(menuLinkId('/', origin), '/');
  });

  test('GitHub 链接返回 github', () => {
    assert.equal(menuLinkId(siteIdentity.github, origin), 'github');
  });

  test('X 链接返回 x', () => {
    assert.equal(menuLinkId(siteIdentity.x, origin), 'x');
  });

  test('邮箱链接返回 email', () => {
    assert.equal(menuLinkId('mailto:a@b.c', origin), 'email');
  });
});
