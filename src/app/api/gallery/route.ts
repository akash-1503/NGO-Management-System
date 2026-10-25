
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const posts = await prisma.galleryPost.findMany({
      where: {
        isPublished: true,
        isDeleted: false,
        ngo: {
          // Add your existing NGO public/active condition here
          // if your schema has one.
        },
      },
      orderBy: [
        { isFeatured: "desc" },
        { publishedAt: "desc" },
        { createdAt: "desc" },
      ],
      include: {
        media: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    const gallery = posts.map((post) => ({
      id: post.id,
      title: post.title,
      description: post.description,
      category: post.category,
      type: post.type,
      createdAt: post.publishedAt ?? post.createdAt,
      coverImage:
        post.thumbnailUrl ??
        post.media.find((item) => item.mediaType === "IMAGE")?.mediaUrl ??
        post.media[0]?.thumbnailUrl ??
        post.media[0]?.mediaUrl ??
        null,
      media: post.media.map((item) => ({
        id: item.id,
        mediaUrl: item.mediaUrl,
        mediaType: item.mediaType,
        thumbnailUrl: item.thumbnailUrl,
      })),
    }));

    return NextResponse.json({
      success: true,
      data: { gallery },
    });
  } catch (error) {
    console.error("Public gallery API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load gallery stories.",
      },
      { status: 500 }
    );
  }
}
