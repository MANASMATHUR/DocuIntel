import { NextRequest, NextResponse } from 'next/server';
import { DPRTriageService, type TriageRequestPayload } from '@/lib/dpdpa/triage-service';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { rawUserPrompt, principalEmail, isIdentityVerified, userContext } = body;

    if (!rawUserPrompt || typeof rawUserPrompt !== 'string') {
      return NextResponse.json(
        { error: 'Missing required field: rawUserPrompt must be a non-empty string.' },
        { status: 400 }
      );
    }

    const payload: TriageRequestPayload = {
      rawUserPrompt,
      principalEmail: principalEmail || 'anonymous.principal@example.com',
      isIdentityVerified: Boolean(isIdentityVerified),
      userContext: userContext || {
        hasActiveSubscription: true,
        hasPendingLitigation: false,
        isMinor: false
      }
    };

    const triageResult = DPRTriageService.triage(payload);

    return NextResponse.json(triageResult);
  } catch (error: any) {
    console.error('DPR Triage API error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to triage Data Principal Request' },
      { status: 500 }
    );
  }
}
