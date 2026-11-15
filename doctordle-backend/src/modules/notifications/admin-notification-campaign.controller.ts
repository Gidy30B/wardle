import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { AdminGuard } from '../admin/admin.guard';
import { NotificationCampaignService } from './notification-campaign.service';

class AdminNotificationCampaignDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  limit?: number;

  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}

class AdminDailyCaseAlertsDto extends AdminNotificationCampaignDto {
  @IsOptional()
  @IsDateString()
  date?: string;
}

class AdminStreakRemindersDto extends AdminNotificationCampaignDto {
  @IsOptional()
  @IsDateString()
  date?: string;
}

class AdminWeeklyDigestDto extends AdminNotificationCampaignDto {
  @IsOptional()
  @IsDateString()
  weekStart?: string;

  @IsOptional()
  @IsDateString()
  weekEnd?: string;
}

@Controller('admin/notifications/campaigns')
@UseGuards(AdminGuard)
export class AdminNotificationCampaignController {
  constructor(
    private readonly notificationCampaignService: NotificationCampaignService,
  ) {}

  @Post('daily-case-alerts')
  enqueueDailyCaseAlerts(@Body() body: AdminDailyCaseAlertsDto = {}) {
    return this.notificationCampaignService.enqueueDailyCaseAlerts(body);
  }

  @Post('streak-reminders')
  enqueueStreakReminders(@Body() body: AdminStreakRemindersDto = {}) {
    return this.notificationCampaignService.enqueueStreakReminders(body);
  }

  @Post('weekly-digest')
  enqueueWeeklyDigest(@Body() body: AdminWeeklyDigestDto = {}) {
    return this.notificationCampaignService.enqueueWeeklyDigest(body);
  }
}
