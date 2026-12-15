import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { TermCategory } from "@prisma/client";

// GET - Fetch all tender terms
export async function GET(request: NextRequest) {
  try {
    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );
    const terms = await db.tenderTerms.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: [
        { order: "asc" },
        { createdAt: "desc" }
      ],
    });

    return NextResponse.json(terms);
  } catch (error) {
    console.error("Error fetching tender terms:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST - Create a new tender term
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { category, title, content, order } = body;
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

    // Validate required fields
    if (!category || !title || !content) {
      return NextResponse.json(
        { message: "Category, title, and content are required" },
        { status: 400 }
      );
    }

    // Validate category
    if (!Object.values(TermCategory).includes(category)) {
      return NextResponse.json(
        { message: "Invalid category" },
        { status: 400 }
      );
    }

    // Determine the order value
    let finalOrder = order;
    
    // If order is not provided, find the last order number for this category and increment it
    if (finalOrder === undefined || finalOrder === null) {
      const lastTermInCategory = await db.tenderTerms.findFirst({
        where: withGpScope({ category: category as TermCategory }, gpProfileId),
        orderBy: { order: "desc" },
        select: { order: true }
      });

      finalOrder = lastTermInCategory ? lastTermInCategory.order + 1 : 0;
    }

    // Create the term
    const term = await db.tenderTerms.create({
      data: {
        category: category as TermCategory,
        title,
        content,
        order: finalOrder,
        isActive: true,
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    });

    return NextResponse.json(term, { status: 201 });
  } catch (error) {
    console.error("Error creating tender term:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
