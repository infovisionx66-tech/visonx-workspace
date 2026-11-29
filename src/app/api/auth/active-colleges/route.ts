import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { HARDCODED_COLLEGES } from '@/lib/hardcoded-auth';

export async function GET() {
  try {
    const colleges = await prisma.college.findMany({
      where: {
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    if (colleges && colleges.length > 0) {
      return NextResponse.json({
        success: true,
        data: colleges,
      });
    }
  } catch (error) {
    console.warn('Failed to load colleges from DB, using hardcoded fallback:', error);
  }

  // Graceful fallback to hardcoded active colleges
  return NextResponse.json({
    success: true,
    data: HARDCODED_COLLEGES,
  });
}
