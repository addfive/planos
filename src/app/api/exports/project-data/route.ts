import { writeAuditLog } from "@/lib/audit";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";
import { generateProjectDataWorkbook, validateExportDateRange } from "@/lib/project-export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const url = new URL(request.url);
  let range: ReturnType<typeof validateExportDateRange>;

  try {
    range = validateExportDateRange(url.searchParams.get("start"), url.searchParams.get("end"));
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "日期范围无效。" },
      { status: 400 }
    );
  }

  try {
    const result = await generateProjectDataWorkbook(user.id, user.timezone, range);
    const filename = `PlanOS_项目数据_${range.start}_${range.end}.xlsx`;

    await writeAuditLog({
      actorUserId: user.id,
      action: "EXPORT_PROJECT_DATA",
      metadata: {
        start: range.start,
        end: range.end,
        days: range.days,
        ...result.counts
      }
    });

    const body = new Uint8Array(result.buffer.byteLength);
    body.set(result.buffer);

    return new Response(body.buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "导出失败，请稍后重试。" },
      { status: 500 }
    );
  }
}
