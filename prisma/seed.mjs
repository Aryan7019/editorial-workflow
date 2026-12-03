import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

function daysAgo(days, hours = 10) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hours, 0, 0, 0);
  return d;
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function main() {
  const forceReset = process.argv.includes("--reset");

  if (forceReset) {
    await db.articleTimelineEvent.deleteMany();
    await db.articleRevision.deleteMany();
    await db.article.deleteMany();
    await db.sectionWriter.deleteMany();
    await db.section.deleteMany();
    await db.session.deleteMany();
    await db.user.deleteMany();
  } else {
    const existingArticles = await db.article.count();
    if (existingArticles > 0) {
      console.log(
        `Database already has ${existingArticles} articles. Pass --reset to re-seed.`
      );
      return;
    }
  }

  const passwordHash = await bcrypt.hash("Newsroom123!", 10);

  const maya = await db.user.upsert({
    where: { email: "maya@newsroom.dev" },
    update: {},
    create: {
      email: "maya@newsroom.dev",
      name: "Maya Lin",
      passwordHash,
      role: "EDITOR",
    },
  });

  const devon = await db.user.upsert({
    where: { email: "devon@newsroom.dev" },
    update: {},
    create: {
      email: "devon@newsroom.dev",
      name: "Devon Brooks",
      passwordHash,
      role: "EDITOR",
    },
  });

  const alex = await db.user.upsert({
    where: { email: "alex@newsroom.dev" },
    update: {},
    create: {
      email: "alex@newsroom.dev",
      name: "Alex Rivera",
      passwordHash,
      role: "WRITER",
    },
  });

  const priya = await db.user.upsert({
    where: { email: "priya@newsroom.dev" },
    update: {},
    create: {
      email: "priya@newsroom.dev",
      name: "Priya Nair",
      passwordHash,
      role: "WRITER",
    },
  });

  const sam = await db.user.upsert({
    where: { email: "sam@newsroom.dev" },
    update: {},
    create: {
      email: "sam@newsroom.dev",
      name: "Sam Ortiz",
      passwordHash,
      role: "WRITER",
    },
  });

  const politics = await db.section.create({
    data: {
      name: "Politics",
      description: "City hall, national policy, and election coverage.",
      owningEditorId: maya.id,
    },
  });

  const culture = await db.section.create({
    data: {
      name: "Culture",
      description: "Film, books, music, and local arts reporting.",
      owningEditorId: devon.id,
    },
  });

  const tech = await db.section.create({
    data: {
      name: "Tech",
      description: "Software, AI policy, hardware, and infrastructure.",
      owningEditorId: maya.id,
    },
  });

  const opinion = await db.section.create({
    data: {
      name: "Opinion",
      description: "Columns, guest essays, and editorial viewpoints.",
      owningEditorId: devon.id,
    },
  });

  const archivedSection = await db.section.create({
    data: {
      name: "Special Reports 2024",
      description: "Completed 2024 investigative series (archived).",
      owningEditorId: maya.id,
      isArchived: true,
    },
  });

  await db.sectionWriter.createMany({
    data: [
      { sectionId: politics.id, userId: alex.id },
      { sectionId: politics.id, userId: priya.id },
      { sectionId: culture.id, userId: priya.id },
      { sectionId: culture.id, userId: sam.id },
      { sectionId: tech.id, userId: alex.id },
      { sectionId: tech.id, userId: sam.id },
      { sectionId: opinion.id, userId: alex.id },
      { sectionId: archivedSection.id, userId: alex.id },
    ],
  });

  // 1. Drafts
  const draft1 = await db.article.create({
    data: {
      sectionId: politics.id,
      authorId: alex.id,
      title: "Transit Authority Budget Hearing Preview",
      body: "Board members meet Thursday to vote on the 2027 rail maintenance allocation and fare-capping pilot.",
      status: "DRAFT",
    },
  });
  await db.articleTimelineEvent.create({
    data: {
      articleId: draft1.id,
      actorId: alex.id,
      eventType: "ARTICLE_CREATED",
      newStatus: "DRAFT",
    },
  });

  const draft2 = await db.article.create({
    data: {
      sectionId: culture.id,
      authorId: sam.id,
      title: "Independent Bookstores Lean Into Late-Night Readings",
      body: "Three neighborhood bookshops have added weeknight author talks after seeing foot traffic double past 7 p.m.",
      status: "DRAFT",
    },
  });
  await db.articleTimelineEvent.create({
    data: {
      articleId: draft2.id,
      actorId: sam.id,
      eventType: "ARTICLE_CREATED",
      newStatus: "DRAFT",
    },
  });

  // 2. In Review (including one authored by Editor Maya to demonstrate no self-approval)
  const review1 = await db.article.create({
    data: {
      sectionId: tech.id,
      authorId: sam.id,
      title: "Municipal Fiber Rollout Reaches Eastern Districts",
      body: "After eighteen months of trenching, municipal gigabit service opens sign-ups for 14,000 additional households.",
      status: "IN_REVIEW",
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: review1.id,
        actorId: sam.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
        createdAt: hoursAgo(20),
      },
      {
        articleId: review1.id,
        actorId: sam.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        createdAt: hoursAgo(18),
      },
      {
        articleId: review1.id,
        actorId: maya.id,
        eventType: "COMMENT_ADDED",
        comment: "Please confirm the household count with the public works press office before we approve.",
        createdAt: hoursAgo(12),
      },
      {
        articleId: review1.id,
        actorId: sam.id,
        eventType: "COMMENT_ADDED",
        comment: "Confirmed with their spokesperson — 14,000 is the exact Q4 phase-two number.",
        createdAt: hoursAgo(8),
      },
    ],
  });

  const reviewByEditor = await db.article.create({
    data: {
      sectionId: politics.id,
      authorId: maya.id,
      title: "Editor Note: How We Cover Local Ballot Measures",
      body: "Ahead of spring primaries, our politics desk is publishing plain-language voter guides alongside every finance filing.",
      status: "IN_REVIEW",
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: reviewByEditor.id,
        actorId: maya.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
        createdAt: hoursAgo(14),
      },
      {
        articleId: reviewByEditor.id,
        actorId: maya.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        createdAt: hoursAgo(13),
      },
    ],
  });

  // 3. Approved (ready for single or bulk scheduling)
  const approved1 = await db.article.create({
    data: {
      sectionId: politics.id,
      authorId: priya.id,
      title: "State Senate Advances Open-Data Procurement Bill",
      body: "Lawmakers voted 28-11 to require machine-readable vendor contracts for all state agencies starting next fiscal year.",
      status: "APPROVED",
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: approved1.id,
        actorId: priya.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
        createdAt: hoursAgo(30),
      },
      {
        articleId: approved1.id,
        actorId: priya.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        createdAt: hoursAgo(26),
      },
      {
        articleId: approved1.id,
        actorId: maya.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "IN_REVIEW",
        newStatus: "APPROVED",
        createdAt: hoursAgo(10),
      },
    ],
  });

  const approved2 = await db.article.create({
    data: {
      sectionId: opinion.id,
      authorId: alex.id,
      title: "Why Public Libraries Need Sunday Hours Back",
      body: "Restoring Sunday staffing costs less than a single highway interchange study and serves working families year-round.",
      status: "APPROVED",
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: approved2.id,
        actorId: alex.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
        createdAt: hoursAgo(40),
      },
      {
        articleId: approved2.id,
        actorId: alex.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        createdAt: hoursAgo(32),
      },
      {
        articleId: approved2.id,
        actorId: devon.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "IN_REVIEW",
        newStatus: "APPROVED",
        createdAt: hoursAgo(6),
      },
    ],
  });

  // 4. Scheduled (Future)
  const scheduledFuture1 = await db.article.create({
    data: {
      sectionId: culture.id,
      authorId: priya.id,
      title: "Weekend Guide: Five Short Films at the Civic Theater",
      body: "The annual regional shorts showcase opens Friday evening with Q&As from four first-time directors.",
      status: "SCHEDULED",
      publishAt: hoursFromNow(18),
      scheduleVersion: 1,
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: scheduledFuture1.id,
        actorId: priya.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
        createdAt: hoursAgo(48),
      },
      {
        articleId: scheduledFuture1.id,
        actorId: priya.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        createdAt: hoursAgo(44),
      },
      {
        articleId: scheduledFuture1.id,
        actorId: devon.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "IN_REVIEW",
        newStatus: "APPROVED",
        createdAt: hoursAgo(24),
      },
      {
        articleId: scheduledFuture1.id,
        actorId: devon.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "APPROVED",
        newStatus: "SCHEDULED",
        note: `Scheduled for ${hoursFromNow(18).toISOString()}`,
        createdAt: hoursAgo(12),
      },
    ],
  });

  const scheduledFuture2 = await db.article.create({
    data: {
      sectionId: tech.id,
      authorId: alex.id,
      title: "Battery Grid Storage Hits Record Peak During Cold Snap",
      body: "Utility-scale lithium-iron-phosphate packs supplied 12% of evening peak demand across the region.",
      status: "SCHEDULED",
      publishAt: hoursFromNow(36),
      scheduleVersion: 1,
    },
  });
  await db.articleTimelineEvent.create({
    data: {
      articleId: scheduledFuture2.id,
      actorId: alex.id,
      eventType: "ARTICLE_CREATED",
      newStatus: "DRAFT",
      createdAt: hoursAgo(24),
    },
  });

  // 5. Overdue Scheduled articles (Goal 10 alerts)
  const overdue1 = await db.article.create({
    data: {
      sectionId: politics.id,
      authorId: alex.id,
      title: "Mayor's Housing Task Force Releases Zoning Memo",
      body: "The 40-page memo recommends allowing fourplexes within half a mile of frequent bus corridors.",
      status: "SCHEDULED",
      publishAt: hoursAgo(3),
      scheduleVersion: 1,
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: overdue1.id,
        actorId: alex.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
        createdAt: hoursAgo(36),
      },
      {
        articleId: overdue1.id,
        actorId: maya.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "IN_REVIEW",
        newStatus: "APPROVED",
        createdAt: hoursAgo(20),
      },
      {
        articleId: overdue1.id,
        actorId: maya.id,
        eventType: "STATUS_CHANGED",
        oldStatus: "APPROVED",
        newStatus: "SCHEDULED",
        note: `Scheduled for ${hoursAgo(3).toISOString()}`,
        createdAt: hoursAgo(10),
      },
    ],
  });

  const overdue2 = await db.article.create({
    data: {
      sectionId: culture.id,
      authorId: sam.id,
      title: "Museum Extends Ceramics Retrospective Through January",
      body: "Strong attendance prompted curators to extend the exhibition by six additional weeks.",
      status: "SCHEDULED",
      publishAt: hoursAgo(26),
      scheduleVersion: 1,
    },
  });
  await db.articleTimelineEvent.create({
    data: {
      articleId: overdue2.id,
      actorId: sam.id,
      eventType: "ARTICLE_CREATED",
      newStatus: "DRAFT",
      createdAt: hoursAgo(60),
    },
  });

  // 6. Published articles across the last 8 weeks (for Dashboard 8-week chart + CSV)
  const publishedSpecs = [
    {
      sectionId: tech.id,
      authorId: alex.id,
      title: "Open-Source Maintainers Push Back on Automated Bug Spam",
      body: "Several widely used libraries have added triage bots to filter low-effort AI-generated pull requests.",
      publishedAt: hoursAgo(12), // this week
    },
    {
      sectionId: politics.id,
      authorId: priya.id,
      title: "City Clerk Launches Instant Campaign Filing Search",
      body: "Voters and reporters can now query itemized contributions minutes after campaigns file quarterly statements.",
      publishedAt: daysAgo(1, 14), // this week
    },
    {
      sectionId: culture.id,
      authorId: sam.id,
      title: "Restored 1960s Jazz Tapes Surface in University Vault",
      body: "Archivists digitized fourteen reels recorded during a three-night campus residency in 1967.",
      publishedAt: daysAgo(8, 11), // 1 week ago
    },
    {
      sectionId: opinion.id,
      authorId: alex.id,
      title: "Stop Treating Sidewalk Repairs as Optional Extras",
      body: "Accessible curb cuts and level pavement are basic transit infrastructure, not decorative upgrades.",
      publishedAt: daysAgo(10, 9), // 1 week ago
    },
    {
      sectionId: tech.id,
      authorId: sam.id,
      title: "Browser Vendors Agree on Shared Passkey Export Format",
      body: "A new draft standard lets users migrate hardware-backed credentials between password managers without re-enrolling.",
      publishedAt: daysAgo(15, 15), // 2 weeks ago
    },
    {
      sectionId: politics.id,
      authorId: alex.id,
      title: "Water Utility Completes Lead Pipe Inventory Ahead of Deadline",
      body: "Interactive street maps now list service-line materials for 92% of residential parcels.",
      publishedAt: daysAgo(22, 10), // 3 weeks ago
    },
    {
      sectionId: culture.id,
      authorId: priya.id,
      title: "How Community Choirs Rebuilt After Pandemic Closures",
      body: "Six amateur ensembles report membership above 2019 levels thanks to sliding-scale dues.",
      publishedAt: daysAgo(24, 16), // 3 weeks ago
    },
    {
      sectionId: tech.id,
      authorId: alex.id,
      title: "Rural Hospitals Test Offline-First Clinic Records",
      body: "Local-first sync lets nurses record vitals during cell outages and reconcile charts automatically.",
      publishedAt: daysAgo(30, 12), // 4 weeks ago
    },
    {
      sectionId: politics.id,
      authorId: priya.id,
      title: "Regional Rail Ridership Tops Pre-2020 Weekday Average",
      body: "Fifteen-minute midday headways pushed Tuesday-Thursday boardings to a six-year high.",
      publishedAt: daysAgo(37, 11), // 5 weeks ago
    },
    {
      sectionId: opinion.id,
      authorId: alex.id,
      title: "Plain Language Should Be Mandatory in Utility Bills",
      body: "Customers should not need a spreadsheet to understand off-peak kilowatt pricing.",
      publishedAt: daysAgo(44, 13), // 6 weeks ago
    },
    {
      sectionId: culture.id,
      authorId: sam.id,
      title: "Neighborhood Mural Project Pairs Students With Sign Painters",
      body: "Twelve storefronts along Oak Avenue received hand-lettered awnings this autumn.",
      publishedAt: daysAgo(50, 14), // 7 weeks ago
    },
  ];

  const createdPublished = [];
  for (const spec of publishedSpecs) {
    const art = await db.article.create({
      data: {
        sectionId: spec.sectionId,
        authorId: spec.authorId,
        title: spec.title,
        body: spec.body,
        status: "PUBLISHED",
        publishedAt: spec.publishedAt,
      },
    });
    createdPublished.push(art);

    await db.articleTimelineEvent.createMany({
      data: [
        {
          articleId: art.id,
          actorId: spec.authorId,
          eventType: "ARTICLE_CREATED",
          newStatus: "DRAFT",
          createdAt: new Date(spec.publishedAt.getTime() - 48 * 3600 * 1000),
        },
        {
          articleId: art.id,
          actorId: spec.authorId,
          eventType: "STATUS_CHANGED",
          oldStatus: "DRAFT",
          newStatus: "IN_REVIEW",
          createdAt: new Date(spec.publishedAt.getTime() - 36 * 3600 * 1000),
        },
        {
          articleId: art.id,
          actorId: maya.id,
          eventType: "STATUS_CHANGED",
          oldStatus: "IN_REVIEW",
          newStatus: "APPROVED",
          createdAt: new Date(spec.publishedAt.getTime() - 12 * 3600 * 1000),
        },
        {
          articleId: art.id,
          actorId: maya.id,
          eventType: "STATUS_CHANGED",
          oldStatus: "APPROVED",
          newStatus: "PUBLISHED",
          createdAt: spec.publishedAt,
        },
      ],
    });
  }

  // 7. Revisions on published articles (one completed, one currently in review)
  const firstPub = createdPublished[0];
  const revDone = await db.articleRevision.create({
    data: {
      articleId: firstPub.id,
      revisionNumber: 1,
      authorId: alex.id,
      title: firstPub.title,
      body:
        firstPub.body +
        "\n\nCorrection: Updated to clarify that maintainers still welcome first-time human contributors.",
      status: "PUBLISHED",
      publishedAt: hoursAgo(4),
    },
  });
  await db.article.update({
    where: { id: firstPub.id },
    data: { body: revDone.body },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: firstPub.id,
        actorId: alex.id,
        eventType: "REVISION_OPENED",
        newStatus: "DRAFT",
        revisionId: revDone.id,
        note: "Opened revision #1",
        createdAt: hoursAgo(8),
      },
      {
        articleId: firstPub.id,
        actorId: alex.id,
        eventType: "REVISION_STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        revisionId: revDone.id,
        note: "Revision #1",
        createdAt: hoursAgo(7),
      },
      {
        articleId: firstPub.id,
        actorId: maya.id,
        eventType: "REVISION_STATUS_CHANGED",
        oldStatus: "IN_REVIEW",
        newStatus: "APPROVED",
        revisionId: revDone.id,
        note: "Revision #1",
        createdAt: hoursAgo(5),
      },
      {
        articleId: firstPub.id,
        actorId: maya.id,
        eventType: "REVISION_PUBLISHED",
        oldStatus: "APPROVED",
        newStatus: "PUBLISHED",
        revisionId: revDone.id,
        note: "Published revision #1",
        createdAt: hoursAgo(4),
      },
    ],
  });

  const secondPub = createdPublished[1];
  const revOpen = await db.articleRevision.create({
    data: {
      articleId: secondPub.id,
      revisionNumber: 1,
      authorId: priya.id,
      title: secondPub.title,
      body:
        secondPub.body +
        "\n\nUpdate: Bulk CSV downloads will also be added to the clerk portal next month.",
      status: "IN_REVIEW",
    },
  });
  await db.articleTimelineEvent.createMany({
    data: [
      {
        articleId: secondPub.id,
        actorId: priya.id,
        eventType: "REVISION_OPENED",
        newStatus: "DRAFT",
        revisionId: revOpen.id,
        note: "Opened revision #1",
        createdAt: hoursAgo(5),
      },
      {
        articleId: secondPub.id,
        actorId: priya.id,
        eventType: "REVISION_STATUS_CHANGED",
        oldStatus: "DRAFT",
        newStatus: "IN_REVIEW",
        revisionId: revOpen.id,
        note: "Revision #1",
        createdAt: hoursAgo(4),
      },
    ],
  });

  // 8. Article inside the archived section
  const archivedArticle = await db.article.create({
    data: {
      sectionId: archivedSection.id,
      authorId: alex.id,
      title: "2024 Regional Broadband Audit Summary",
      body: "Final summary of the 2024 special series covering rural and urban download speed measurements.",
      status: "PUBLISHED",
      publishedAt: daysAgo(52, 10),
    },
  });
  await db.articleTimelineEvent.create({
    data: {
      articleId: archivedArticle.id,
      actorId: alex.id,
      eventType: "ARTICLE_CREATED",
      newStatus: "DRAFT",
      createdAt: daysAgo(53, 10),
    },
  });

  console.log("Seed complete: 5 users, 5 sections (1 archived), 22 articles.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
