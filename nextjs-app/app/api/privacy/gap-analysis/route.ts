import { NextRequest, NextResponse } from 'next/server';
import { DPDGAPrivacyAnalyzer, type SaasPipelineProfile } from '@/lib/dpdpa/gap-analyzer';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { privacyNoticeText, saasProfile } = body;

    if (!privacyNoticeText || typeof privacyNoticeText !== 'string') {
      return NextResponse.json(
        { error: 'Missing required field: privacyNoticeText must be a non-empty string.' },
        { status: 400 }
      );
    }

    const defaultProfile: SaasPipelineProfile = {
      productName: saasProfile?.productName || 'DocuCloud Analytics SaaS',
      dataCategoriesCollected: saasProfile?.dataCategoriesCollected || [
        'User Email',
        'Device IP & Telemetry',
        'Authentication Credentials',
        'Customer Contract Metadata'
      ],
      thirdPartySubprocessors: saasProfile?.thirdPartySubprocessors || [
        'AWS S3 (US-East)',
        'Stripe Payments',
        'Mixpanel Analytics'
      ],
      dataRetentionPolicy: saasProfile?.dataRetentionPolicy || 'Indefinite retention until account deletion',
      targetAudienceUnder18: Boolean(saasProfile?.targetAudienceUnder18),
      cookieTrackingPractices: saasProfile?.cookieTrackingPractices || 'Behavioral session telemetry and third-party advertising pixels',
      grievanceOfficerPublished: Boolean(saasProfile?.grievanceOfficerPublished)
    };

    const result = DPDGAPrivacyAnalyzer.analyze(privacyNoticeText, defaultProfile);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Privacy gap analysis error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to analyze privacy document' },
      { status: 500 }
    );
  }
}
