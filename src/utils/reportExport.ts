import type { Project } from '../types';
import {
  aggregate,
  computeBoqVariationStats,
  DAY_LABELS,
  fmtDateVn,
  fmtNum,
  fmtVnd,
  getBoqItemVariationAmount,
  getCat,
  getProjectSchedule,
  getWeekBundle,
  weekRange,
} from './calculations';
import { aggregateWeeklyFromDaily, getDailyLog } from './dailyConversions';

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function wrapExcelWorkbookHtml(sheetTitle: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(sheetTitle)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #17211b; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 14px; }
    th, td { border: 1px solid #b9cbbd; padding: 5px 8px; vertical-align: middle; }
    th { background: #2f7d36; color: #ffffff; font-weight: bold; text-align: left; }
    .subhead { background: #e9f3eb; color: #28572b; font-weight: bold; }
    .title { font-size: 15pt; font-weight: bold; color: #28572b; }
    .subtitle { font-size: 10pt; color: #4a5a50; }
    .num { text-align: right; mso-number-format:"#,##0.##"; }
    .center { text-align: center; }
    .total { background: #f2f7f3; font-weight: bold; }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

function downloadExcelWorkbook(filename: string, sheetTitle: string, bodyHtml: string) {
  const html = wrapExcelWorkbookHtml(sheetTitle, bodyHtml);
  const blob = new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildDailyExcelBody(project: Project, week: string, date: string): string {
  const cat = getCat(project);
  const log = getDailyLog(project, week, date);
  const dailyEntries = (project.entries || []).filter((e) => e.date === date);

  const totalsByR: Record<string, number> = {};
  const totalsUpToDate: Record<string, number> = {};
  (project.entries || []).forEach((e) => {
    if (!e.date || e.date > date) return;
    const isToday = e.date === date;
    Object.entries(e.q || {}).forEach(([rKey, val]) => {
      const v = Number(val) || 0;
      totalsUpToDate[rKey] = (totalsUpToDate[rKey] || 0) + v;
      if (isToday) {
        totalsByR[rKey] = (totalsByR[rKey] || 0) + v;
      }
    });
  });
  const dailyBoqSummary = cat.boq
    .filter((item) => (totalsByR[String(item.r)] || 0) > 0)
    .map((item) => ({
      item,
      qty: totalsByR[String(item.r)] || 0,
      periodCum: totalsUpToDate[String(item.r)] || 0,
    }));

  const totalPlanned = log.crews.reduce((s, c) => s + (Number(c.planned) || 0), 0);
  const totalActual = log.crews.reduce((s, c) => s + (Number(c.actual) || 0), 0);

  const commandStaffList = (log.commandStaff || []).filter(
    (m) => m.fullName.trim() || m.role.trim()
  );

  const body = `
    <table>
      <tr><td colspan="6" class="title">CÔNG TY TNHH HÀ XANH HOUSE — BÁO CÁO NGÀY CÔNG TRƯỜNG</td></tr>
      <tr><td colspan="6" class="subtitle">Dự án: <b>${escHtml(project.name)}</b> | Ngày: <b>${escHtml(fmtDateVn(date))}</b> (Tuần ${escHtml(week)})</td></tr>
      <tr>
        <td><b>Công trình:</b></td><td colspan="2">${escHtml(cat.meta.congtrinh)}</td>
        <td><b>Kỹ sư hiện trường:</b></td><td colspan="2">${escHtml(log.engineerName || '—')}</td>
      </tr>
      <tr>
        <td><b>Thời tiết sáng / chiều:</b></td><td colspan="2">${escHtml(log.weatherMorning)} / ${escHtml(log.weatherAfternoon)} (${escHtml(log.temperature || '—')})</td>
        <td><b>Ảnh hưởng tiến độ:</b></td><td colspan="2">${escHtml(log.weatherNote || 'Không ảnh hưởng')}</td>
      </tr>
    </table>

    <table>
      <tr><td colspan="3" class="subhead">1A. BAN CHỈ HUY CÔNG TRƯỜNG TRONG NGÀY</td></tr>
      <tr>
        <th class="center">STT</th>
        <th>Họ và tên</th>
        <th>Chức vụ</th>
      </tr>
      ${
        commandStaffList.length === 0
          ? '<tr><td colspan="3" class="center">Chưa nhập danh sách Ban chỉ huy trong ngày</td></tr>'
          : commandStaffList
              .map(
                (m, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td>${escHtml(m.fullName || '—')}</td>
          <td>${escHtml(m.role || '—')}</td>
        </tr>`
              )
              .join('')
      }
    </table>

    <table>
      <tr><td colspan="5" class="subhead">1B. NHÂN CÔNG HIỆN TRƯỜNG THEO TỔ / ĐỘI</td></tr>
      <tr>
        <th class="center">STT</th>
        <th>Tổ / Nhóm nhân công</th>
        <th class="num">Kế hoạch</th>
        <th class="num">Thực tế</th>
        <th>Nội dung công việc</th>
      </tr>
      ${log.crews
        .map(
          (c, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td>${escHtml(c.crewName)}</td>
          <td class="num">${Number(c.planned) || 0}</td>
          <td class="num">${Number(c.actual) || 0}</td>
          <td>${escHtml(c.workContent)}</td>
        </tr>`
        )
        .join('')}
      <tr class="total">
        <td colspan="2" class="center">TỔNG NHÂN CÔNG TRONG NGÀY</td>
        <td class="num">${totalPlanned}</td>
        <td class="num">${totalActual}</td>
        <td>${totalPlanned > 0 ? `Đạt ${fmtNum((totalActual / totalPlanned) * 100, 1)}%` : ''}</td>
      </tr>
    </table>

    <table>
      <tr><td colspan="9" class="subhead">2. MÁY THI CÔNG & NHIÊN LIỆU TIÊU THỤ TRONG NGÀY</td></tr>
      <tr>
        <th class="center">STT</th>
        <th>Loại máy / Thiết bị</th>
        <th class="num">SL</th>
        <th class="num">Thời lượng</th>
        <th>ĐV</th>
        <th>Nhiên liệu</th>
        <th class="num">Tiêu thụ</th>
        <th class="num">Cấp mới</th>
        <th>Vị trí / Ghi chú</th>
      </tr>
      ${
        log.equipment.length === 0
          ? '<tr><td colspan="9" class="center">Không ghi nhận máy thi công trong ngày</td></tr>'
          : log.equipment
              .map(
                (eq, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td>${escHtml(eq.machineName)}</td>
          <td class="num">${Number(eq.count) || 0}</td>
          <td class="num">${Number(eq.shiftsOrHours) || 0}</td>
          <td>${escHtml(eq.unitTime)}</td>
          <td>${escHtml(eq.fuelType)}</td>
          <td class="num">${Number(eq.fuelUsed) || 0}</td>
          <td class="num">${Number(eq.fuelRefilled) || 0}</td>
          <td>${escHtml(eq.note)}</td>
        </tr>`
              )
              .join('')
      }
    </table>

    <table>
      <tr><td colspan="7" class="subhead">2B. VẬT TƯ NHẬP &amp; SỬ DỤNG TRONG NGÀY</td></tr>
      <tr>
        <th class="center">STT</th>
        <th>Mã VT</th>
        <th>Tên vật tư / Quy cách</th>
        <th>ĐV</th>
        <th class="num">Nhập về ngày</th>
        <th class="num">Sử dụng ngày</th>
        <th>Nguồn cấp / Ghi chú</th>
      </tr>
      ${
        (log.materials || []).length === 0
          ? '<tr><td colspan="7" class="center">Không phát sinh nhập / sử dụng vật tư trong ngày</td></tr>'
          : (log.materials || [])
              .map(
                (mat, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td>${escHtml(mat.code || '—')}</td>
          <td>${escHtml(mat.materialName)}</td>
          <td>${escHtml(mat.unit)}</td>
          <td class="num">${Number(mat.inQty) || 0}</td>
          <td class="num">${Number(mat.usedQty) || 0}</td>
          <td>${escHtml(mat.supplierOrNote)}</td>
        </tr>`
              )
              .join('')
      }
    </table>

    <table>
      <tr><td colspan="5" class="subhead">3. TỔNG HỢP KHỐI LƯỢNG BOQ QUY ĐỔI TRONG NGÀY &amp; LŨY KẾ KỲ NÀY</td></tr>
      <tr>
        <th>STT BOQ</th>
        <th>Tên đầu mục BOQ</th>
        <th>Đơn vị</th>
        <th class="num">Khối lượng ngày</th>
        <th class="num">Lũy kế kỳ này</th>
      </tr>
      ${
        dailyBoqSummary.length === 0
          ? '<tr><td colspan="5" class="center">Chưa phát sinh khối lượng BOQ trong ngày</td></tr>'
          : dailyBoqSummary
              .map(
                ({ item, qty, periodCum }) => `
        <tr>
          <td>${escHtml(item.stt)}</td>
          <td>${escHtml(item.name)}</td>
          <td>${escHtml(item.unit)}</td>
          <td class="num">${qty.toFixed(3)}</td>
          <td class="num">${periodCum.toFixed(3)}</td>
        </tr>`
              )
              .join('')
      }
    </table>

    <table>
      <tr><td colspan="7" class="subhead">4. NGHIỆM THU CÔNG VIỆC HOÀN THÀNH TRONG NGÀY</td></tr>
      <tr>
        <th class="center">STT</th>
        <th>Công việc hoàn thành</th>
        <th>Vị trí / Lý trình</th>
        <th>Khối lượng NT</th>
        <th>Giờ &amp; TVGS</th>
        <th>Kết quả</th>
        <th>Ghi chú</th>
      </tr>
      ${
        (log.acceptances || []).length === 0
          ? '<tr><td colspan="7" class="center">Chưa ghi nhận phiếu nghiệm thu công việc hoàn thành trong ngày</td></tr>'
          : (log.acceptances || [])
              .map(
                (ac, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td>${escHtml(ac.workName)}</td>
          <td>${escHtml(ac.location)}</td>
          <td>${escHtml(ac.completedQty)}</td>
          <td>${escHtml([ac.acceptanceTime, ac.tvgsPerson].filter(Boolean).join(' · ') || '—')}</td>
          <td>${escHtml(ac.result)}</td>
          <td>${escHtml(ac.note)}</td>
        </tr>`
              )
              .join('')
      }
    </table>

    <table>
      <tr><td colspan="4" class="subhead">5. NHẬT KÝ CÔNG VIỆC &amp; VƯỚNG MẮC HIỆN TRƯỜNG</td></tr>
      ${dailyEntries
        .map(
          (e, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td colspan="3">${escHtml(e.title)}</td>
        </tr>`
        )
        .join('')}
      <tr>
        <td><b>Tồn tại / Kiến nghị:</b></td>
        <td colspan="3">${escHtml(log.siteIssueNote || 'Không có')}</td>
      </tr>
    </table>
  `;

  return body;
}

export function buildDailyExcelBlob(project: Project, week: string, date: string): Blob {
  const html = wrapExcelWorkbookHtml(
    `Báo cáo ngày ${fmtDateVn(date)}`,
    buildDailyExcelBody(project, week, date)
  );
  return new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
}

export function exportDailyExcel(project: Project, week: string, date: string) {
  downloadExcelWorkbook(
    `BaoCaoNgay_${project.id}_${date}.xls`,
    `Báo cáo ngày ${fmtDateVn(date)}`,
    buildDailyExcelBody(project, week, date)
  );
}

export function buildWeeklyExcelBody(project: Project, week: string): string {
  const cat = getCat(project);
  const ag = aggregate(project, week);
  const bundle = getWeekBundle(project, week);
  const [startStr, endStr] = weekRange(week);
  const dailySummary = aggregateWeeklyFromDaily(project, week);

  const totalPlanned = dailySummary.totalPlanned;
  const totalActual = dailySummary.totalActual;
  const doUsed = dailySummary.fuelTotals.doUsed;
  const gasUsed = dailySummary.fuelTotals.gasUsed;
  const elecUsed = dailySummary.fuelTotals.elecUsed;

  const activeBoq = cat.boq.filter((l) => (ag.wk[String(l.r)] || 0) > 0);
  const boqToExport = activeBoq.length > 0 ? activeBoq : cat.boq;
  const schedule = getProjectSchedule(project);
  const varStats = computeBoqVariationStats(cat.boq);

  const body = `
    <table>
      <tr><td colspan="18" class="title">CÔNG TY TNHH HÀ XANH HOUSE — BÁO CÁO TUẦN CÔNG TRƯỜNG</td></tr>
      <tr><td colspan="18" class="subtitle">Dự án: <b>${escHtml(project.name)}</b> | Tuần: <b>${escHtml(week)}</b> (${escHtml(fmtDateVn(startStr))} → ${escHtml(fmtDateVn(endStr))}) | Đã lập nhật ký: <b>${dailySummary.savedDayCount}/7</b> ngày | Chủ đầu tư: ${escHtml(cat.meta.cdt || '—')}</td></tr>
      <tr>
        <td colspan="6"><b>Nhân công tuần (TT/KH):</b> ${totalActual} / ${totalPlanned} người</td>
        <td colspan="6"><b>Nhiên liệu tuần:</b> Dầu DO ${fmtNum(doUsed, 1)} L · Xăng ${fmtNum(gasUsed, 1)} L · Điện ${fmtNum(elecUsed, 1)} kWh</td>
        <td colspan="6"><b>Tiến độ:</b> ${escHtml(schedule.status)}${schedule.extensionDays > 0 ? ` (Gia hạn +${schedule.extensionDays} ngày → ${escHtml(fmtDateVn(schedule.extendedEndDate))})` : ''} | <b>An toàn:</b> ${escHtml(bundle.safety.rating)}</td>
      </tr>
      <tr>
        <td colspan="18"><b>Tổng hợp phát sinh BOQ:</b> ${varStats.changedCount} đầu mục biến động · Giá trị phát sinh ròng: <b>${escHtml(fmtVnd(varStats.variationTotal))}</b> · Giá trị sau ĐC: <b>${escHtml(fmtVnd(varStats.adjustedTotal))}</b></td>
      </tr>
    </table>

    <table>
      <tr><td colspan="6" class="subhead">1. TỔNG HỢP THỜI TIẾT &amp; NHÂN LỰC TỪ BÁO CÁO NGÀY TUẦN ${escHtml(week)}</td></tr>
      <tr>
        <th>Ngày</th>
        <th>Thời tiết</th>
        <th class="num">Kế hoạch</th>
        <th class="num">Thực tế</th>
        <th class="num">Dầu DO (L)</th>
        <th>Nội dung công việc chính</th>
      </tr>
      ${dailySummary.days
        .map(
          (d) => `
        <tr>
          <td>${escHtml(`${d.dayName} (${d.shortDate})`)}</td>
          <td>${escHtml(d.weather)}</td>
          <td class="num">${d.planned}</td>
          <td class="num">${d.actual}</td>
          <td class="num">${d.doUsed ? d.doUsed.toFixed(1) : ''}</td>
          <td>${escHtml(d.workContent)}</td>
        </tr>`
        )
        .join('')}
      <tr class="total">
        <td colspan="2" class="center">TỔNG CỘNG TUẦN</td>
        <td class="num">${totalPlanned}</td>
        <td class="num">${totalActual}</td>
        <td class="num">${doUsed.toFixed(1)}</td>
        <td></td>
      </tr>
    </table>

    <table>
      <tr><td colspan="6" class="subhead">1B. TỔNG HỢP MÁY THI CÔNG &amp; NHIÊN LIỆU TUẦN (TỪ BÁO CÁO NGÀY)</td></tr>
      <tr>
        <th>Loại máy / Thiết bị</th>
        <th class="num">Số ngày</th>
        <th class="num">Tổng ca/giờ</th>
        <th>Nhiên liệu</th>
        <th class="num">Tiêu thụ tuần</th>
        <th>Cấp mới &amp; Ghi chú</th>
      </tr>
      ${
        dailySummary.equipmentSummary.length === 0
          ? '<tr><td colspan="6" class="center">Chưa có dữ liệu máy từ báo cáo ngày</td></tr>'
          : dailySummary.equipmentSummary
              .map(
                (eq) => `
        <tr>
          <td>${escHtml(eq.machineName)}</td>
          <td class="num">${eq.daysWorked}</td>
          <td class="num">${eq.totalTimeUnits.toFixed(1)} ${escHtml(eq.unitTime)}</td>
          <td>${escHtml(eq.fuelType)}</td>
          <td class="num">${eq.totalFuelUsed.toFixed(1)}</td>
          <td>Cấp mới: ${eq.totalFuelRefilled.toFixed(1)} ${eq.notes.length ? `· ${escHtml(eq.notes.join('; '))}` : ''}</td>
        </tr>`
              )
              .join('')
      }
    </table>

    <table>
      <tr><td colspan="7" class="subhead">1C. TỔNG HỢP VẬT TƯ NHẬP &amp; SỬ DỤNG TUẦN ${escHtml(week)}</td></tr>
      <tr>
        <th>Mã VT</th>
        <th>Tên vật tư / Quy cách</th>
        <th>ĐV</th>
        <th class="num">Số ngày</th>
        <th class="num">Nhập trong tuần</th>
        <th class="num">Sử dụng tuần</th>
        <th>Nguồn cấp / Ghi chú</th>
      </tr>
      ${
        dailySummary.materialsSummary.length === 0 && bundle.materials.length === 0
          ? '<tr><td colspan="7" class="center">Chưa ghi nhận vật tư nhập / sử dụng trong tuần</td></tr>'
          : [
              ...dailySummary.materialsSummary.map(
                (m) => `
        <tr>
          <td>${escHtml(m.code)}</td>
          <td>${escHtml(m.materialName)}</td>
          <td>${escHtml(m.unit)}</td>
          <td class="num">${m.daysCount}</td>
          <td class="num">${m.totalInQty.toFixed(2)}</td>
          <td class="num">${m.totalUsedQty.toFixed(2)}</td>
          <td>${escHtml(m.notes.join('; ') || 'Từ Báo cáo ngày')}</td>
        </tr>`
              ),
              ...bundle.materials.map(
                (m) => `
        <tr>
          <td>${escHtml(m[0])}</td>
          <td>${escHtml(m[1])}</td>
          <td>${escHtml(m[2])}</td>
          <td class="num">Tuần</td>
          <td class="num">${Number(m[3] || 0).toFixed(2)}</td>
          <td class="num">—</td>
          <td>${escHtml(m[4])} (Bảng vật tư tuần)</td>
        </tr>`
              ),
            ].join('')
      }
    </table>

    <table>
      <tr><td colspan="18" class="subhead">2. KHỐI LƯỢNG &amp; QUY ĐỔI BOQ TUẦN ${escHtml(week)} (${activeBoq.length} đầu mục phát sinh)</td></tr>
      <tr>
        <th>STT</th>
        <th>Đầu mục công việc</th>
        <th>ĐV</th>
        <th class="num">KL Hợp đồng</th>
        <th class="num">KL Phát sinh</th>
        <th class="num">KL Sau ĐC</th>
        <th class="num">GT Phát sinh</th>
        ${DAY_LABELS.map((d) => `<th class="num">${d}</th>`).join('')}
        <th class="num">KL tuần</th>
        <th class="num">Lũy kế kỳ này</th>
        <th class="num">Tổng lũy kế</th>
        <th class="num">% Sau ĐC</th>
      </tr>
      ${boqToExport
        .map((l) => {
          const w = ag.wk[String(l.r)] || 0;
          const periodCum = ag.cum[String(l.r)] || 0;
          const base = (l.prev || 0) + (l.cur || 0);
          const cum = base + periodCum;
          const vq = Number(l.varQty) || 0;
          const adjHd = Math.max(0, (l.hd || 0) + vq);
          const varAmt = getBoqItemVariationAmount(l);
          const d = ag.days[String(l.r)] || [0, 0, 0, 0, 0, 0, 0];
          const pct = adjHd > 0 ? (cum / adjHd) * 100 : 0;
          return `
        <tr>
          <td>${escHtml(l.stt)}</td>
          <td>${escHtml(l.name)}</td>
          <td>${escHtml(l.unit)}</td>
          <td class="num">${l.hd.toFixed(2)}</td>
          <td class="num">${vq ? vq.toFixed(2) : ''}</td>
          <td class="num">${adjHd.toFixed(2)}</td>
          <td class="num">${varAmt ? Math.round(varAmt) : ''}</td>
          ${d.map((val) => `<td class="num">${val ? val.toFixed(2) : ''}</td>`).join('')}
          <td class="num">${w.toFixed(2)}</td>
          <td class="num">${periodCum.toFixed(2)}</td>
          <td class="num">${cum.toFixed(2)}</td>
          <td class="num">${pct.toFixed(1)}%</td>
        </tr>`;
        })
        .join('')}
    </table>

    <table>
      <tr><td colspan="3" class="subhead">3. NGHIỆM THU &amp; HỒ SƠ CHẤT LƯỢNG</td></tr>
      <tr><th>Hạng mục kiểm tra</th><th>Kết quả</th><th>Ghi chú</th></tr>
      ${bundle.qa
        .map(
          (q) => `<tr><td>${escHtml(q[0])}</td><td>${escHtml(q[1])}</td><td>${escHtml(q[2])}</td></tr>`
        )
        .join('')}
    </table>

    <table>
      <tr><td colspan="4" class="subhead">4. KIẾN NGHỊ &amp; ĐỀ XUẤT AN TOÀN TUẦN</td></tr>
      <tr><th>Nội dung kiến nghị</th><th>Mức độ</th><th>Đơn vị xử lý</th><th>Thời hạn</th></tr>
      ${bundle.safety.proposals
        .map(
          (p) =>
            `<tr><td>${escHtml(p.title)}</td><td>${escHtml(p.priority)}</td><td>${escHtml(p.assignee)}</td><td>${escHtml(p.deadline)}</td></tr>`
        )
        .join('')}
    </table>

    <table>
      <tr><td colspan="5" class="subhead">5. TIẾN ĐỘ HỢP ĐỒNG &amp; PHỤ LỤC GIA HẠN</td></tr>
      <tr><th>Mốc / Hạng mục</th><th>Bắt đầu KH</th><th>Hạn HĐ</th><th>Hạn sau GH</th><th>Tiến độ / Ghi chú</th></tr>
      ${schedule.milestones
        .map(
          (m) =>
            `<tr><td>${escHtml(m.name)}</td><td>${escHtml(fmtDateVn(m.plannedStart))}</td><td>${escHtml(fmtDateVn(m.plannedEnd))}</td><td>${escHtml(fmtDateVn(m.extendedEnd))}</td><td>${m.progressPct}% ${m.note ? `— ${escHtml(m.note)}` : ''}</td></tr>`
        )
        .join('')}
      ${schedule.extensions
        .map(
          (ex) =>
            `<tr><td><b>Phụ lục ${escHtml(ex.decisionNo)}</b> (${escHtml(ex.status)})</td><td>+${ex.extensionDays} ngày</td><td colspan="2">${escHtml(fmtDateVn(ex.newEndDate))}</td><td>${escHtml(ex.reason)}</td></tr>`
        )
        .join('')}
    </table>
  `;

  return body;
}

export function buildWeeklyExcelBlob(project: Project, week: string): Blob {
  const html = wrapExcelWorkbookHtml(
    `Báo cáo tuần ${week}`,
    buildWeeklyExcelBody(project, week)
  );
  return new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
}

export function exportWeeklyExcel(project: Project, week: string) {
  downloadExcelWorkbook(
    `BaoCaoTuan_${project.id}_${week}.xls`,
    `Báo cáo tuần ${week}`,
    buildWeeklyExcelBody(project, week)
  );
}
