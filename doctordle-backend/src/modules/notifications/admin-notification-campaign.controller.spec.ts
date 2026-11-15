import { AdminNotificationCampaignController } from './admin-notification-campaign.controller';
import { AdminGuard } from '../admin/admin.guard';

describe('AdminNotificationCampaignController', () => {
  const campaigns = {
    enqueueDailyCaseAlerts: jest.fn(),
    enqueueStreakReminders: jest.fn(),
    enqueueWeeklyDigest: jest.fn(),
  };
  const controller = new AdminNotificationCampaignController(campaigns as never);

  beforeEach(() => jest.clearAllMocks());

  it('is protected by the admin-only guard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      AdminNotificationCampaignController,
    ) as unknown[];

    expect(guards).toContain(AdminGuard);
  });

  it('previews and sends daily case alerts through the shared campaign service', async () => {
    campaigns.enqueueDailyCaseAlerts.mockResolvedValue({ dryRun: true });

    await expect(
      controller.enqueueDailyCaseAlerts({ dryRun: true, limit: 250 }),
    ).resolves.toEqual({ dryRun: true });
    expect(campaigns.enqueueDailyCaseAlerts).toHaveBeenCalledWith({
      dryRun: true,
      limit: 250,
    });
  });

  it('forwards streak and digest campaign bounds', () => {
    controller.enqueueStreakReminders({ date: '2026-11-15', limit: 100 });
    controller.enqueueWeeklyDigest({
      weekStart: '2026-11-02',
      weekEnd: '2026-11-09',
      limit: 100,
    });

    expect(campaigns.enqueueStreakReminders).toHaveBeenCalledWith({
      date: '2026-11-15',
      limit: 100,
    });
    expect(campaigns.enqueueWeeklyDigest).toHaveBeenCalledWith({
      weekStart: '2026-11-02',
      weekEnd: '2026-11-09',
      limit: 100,
    });
  });
});
