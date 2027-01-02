(() => {
  // V 由注入器按 dict.json / inject.js 的内容戳生成：版本一致时重复注入直接跳过；
  // 版本变化时保留原文记忆、拆掉旧实例后重新安装，实现词典热更新
  const V = "__VERSION__";
  if (window.__capyZh && window.__capyZhVersion === V) { return "skip"; }
  // 注入器每 2 秒查一次 __capyZh；界面还在启动时 __capyZh 尚未置位，
  // 必须用 __capyZhBoot 提前占坑，否则会被反复注入、把启动过程拖死
  if (window.__capyZhBoot) { return "skip"; }
  const isReload = !!(window.__capyZh || window.__capyZhTeardown);
  if (isReload) {
    try { if (typeof window.__capyZhTeardown === "function") { window.__capyZhTeardown(); } } catch (e) {}
    window.__capyZhTeardown = null;
    window.__capyZh = false;
    window.__capyZhVersion = "";
  }
  window.__capyZhBoot = true;
  // 每次安装递增代号：热重载后旧节点上的 __zhLast 仍属旧代号，会被新词典重新翻译
  const GEN = (window.__capyZhGen = (window.__capyZhGen || 0) + 1);
  function clearBoot() {
    try { delete window.__capyZhBoot; } catch (e) { window.__capyZhBoot = false; }
  }
  const D = __DICT__;
  const has = k => Object.prototype.hasOwnProperty.call(D, k);
  const CJK = /[\u4e00-\u9fff]/;

  const WD = { Sunday: "周日", Monday: "周一", Tuesday: "周二", Wednesday: "周三", Thursday: "周四", Friday: "周五", Saturday: "周六" };
  const MO = { Jan: "1月", Feb: "2月", Mar: "3月", Apr: "4月", May: "5月", Jun: "6月", Jul: "7月", Aug: "8月", Sep: "9月", Oct: "10月", Nov: "11月", Dec: "12月" };

  // 词级兜底：把英文词组里的单词逐词替换（仅用于模板已命中的结果）
  const CONN = { and: "与", or: "或", of: "的", in: "在", to: "到", for: "用于", the: "", a: "", an: "" };
  function sub(s) {
    if (!s) { return s; }
    if (has(s)) { return D[s]; }
    const parts = s.split(" ");
    let changed = false;
    let out = "";
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      let seg = null;
      if (has(p)) { seg = D[p]; changed = true; }
      else if (Object.prototype.hasOwnProperty.call(CONN, p.toLowerCase())) { seg = CONN[p.toLowerCase()]; changed = true; }
      else {
        const w = wordFallback(p);
        if (w !== null) { seg = w; changed = true; }
      }
      if (seg === null) { seg = p; }
      if (out && !CJK.test(out.slice(-1)) && !CJK.test(seg.slice(0, 1))) { out += " "; }
      out += seg;
    }
    return changed ? out : s;
  }

  const TPL = [
    [/^\$([\d,.]+)\/mo of usage$/, m => "含 $" + m[1] + "/月 用量"],
    [/^then \$([\d,.]+)\/mo$/, m => "之后 $" + m[1] + "/月"],
    [/^\$([\d,.]+)\/mo$/, m => "$" + m[1] + "/月"],
    [/^([\d,]+) machine minutes · ([\d,]+) review credits a month$/, m => m[1] + " 机器分钟 · 每月 " + m[2] + " 点评审额度"],
    [/^([\d,]+) review credits a month$/, m => "每月 " + m[1] + " 点评审额度"],
    [/^Start (Capy [A-Za-z]+) for (\$[\d,.]+)$/, m => "以 " + m[2] + " 开始使用 " + (D[m[1]] || m[1])],
    [/^Save (\d+)%$/, m => "省 " + m[1] + "%"],
    [/^Add credits from (\$[\d,.]+)$/, m => m[1] + " 起添加抵扣金"],
    [/^(\d+) waiting on you in the crew$/, m => "有 " + m[1] + " 个队员会话等你处理"],
    [/^Open Image #(\d+): (.+)$/, m => "打开图片 #" + m[1] + "：" + m[2]],
    [/^(.+) of (.+) token budget used, (\d+)%$/, m => "已用 " + m[1] + " / " + m[2] + " Token 预算，" + m[3] + "%"],
    [/^Machine, (.+), worktree$/, m => "机器，" + m[1] + "，工作树"],
    [/^Machine, (.+), current checkout$/, m => "机器，" + m[1] + "，当前检出"],
    [/^This (.+) was unpaired$/, m => "这台" + sub(m[1]) + "已取消配对"],
    [/^This (.+)['’]s pairing is broken$/, m => "这台" + sub(m[1]) + "的配对已损坏"],
    [/^This (.+) needs an update$/, m => "这台" + sub(m[1]) + "需要更新"],
    [/^This (.+) is offline$/, m => "这台" + sub(m[1]) + "当前离线"],
    [/^This (.+) isn['’]t paired with (.+)$/, m => "这台" + sub(m[1]) + "尚未与" + sub(m[2]) + "配对"],
    [/^This (.+) is paired into (.+) under another account$/, m => "这台" + sub(m[1]) + "已在另一账户下配对到" + sub(m[2])],
    [/^This (.+) is paired into an organization this account isn['’]t part of$/, m => "这台" + sub(m[1]) + "已配对到一个当前账户不属于的组织"],
    [/^This (.+) has a pairing for an organization this account can no longer access$/, m => "这台" + sub(m[1]) + "的配对属于当前账户已无权访问的组织"],
    [/^This (.+) is inside a linked repository, so new clones go to (.+)$/, m => m[1] + "位于已关联的仓库内，因此新克隆会放到 " + m[2]],
    [/^(.+) requires two-step verification for this device$/, m => m[1] + " 要求此设备进行两步验证"],
    [/^[Tt]his Mac$/, m => "这台 Mac"],
    [/^The saved pairing can['’]?t be read on this (.+)$/, m => "无法在这台" + sub(m[1]) + "上读取已保存的配对"],
    [/^Update Capy to reconnect this (.+)$/, m => "更新 Capy 以重新连接这台" + sub(m[1])],
    [/^Could not pair this (.+)$/, m => "无法配对这台" + sub(m[1])],
    [/^What this (.+) shares$/, m => (m[1] === "device" ? "此设备共享的内容" : "这台 " + m[1] + " 共享的内容")],
    [/^Where this (.+) clones the repositories of a new project, never inside a linked repository$/, m => "这台 " + m[1] + " 克隆新项目仓库的位置，绝不会放在已关联的仓库内"],
    [/^Where Capy creates a worktree for each new thread on this (.+), existing ones stay where they are$/, m => "Capy 在这台 " + m[1] + " 上为每个新会话创建工作树的位置，已有工作树保持原位"],
    [/^Start a thread on this (.+) and pick the project['’]s folder$/, m => "在这台 " + m[1] + " 上开始一个会话，并选择项目文件夹"],
    [/^Editor for threads on this (.+), cloud machine files open in the pane$/, m => "这台 " + m[1] + " 上会话使用的编辑器，云端机器上的文件会在面板中打开"],
    [/^Every thread of yours can click and type in apps on this (.+); PR reviews and automations someone else edited never can$/, m => "你的所有会话都可以在这台 " + m[1] + " 上的应用中点击和输入；其他人编辑过的 PR 评审和自动化永远不可以"],
    [/^The device owner['’]s threads can click and type in apps on this (.+); others ask the owner first$/, m => "设备所有者的会话可以在这台 " + m[1] + " 上的应用中点击和输入；其他人需先征得所有者同意"],
    [/^Each thread asks you before it clicks or types in apps on this (.+)$/, m => "每个会话在这台 " + m[1] + " 上的应用中点击或输入前都会询问你"],
    [/^Each thread asks the device owner before it clicks or types in apps on this (.+)$/, m => "每个会话在这台 " + m[1] + " 上的应用中点击或输入前都会询问设备所有者"],
    [/^Anyone in (.+) can run threads on this device, reach it from any thread, and message its threads, organization API keys included; everything runs under your local git identity$/, m => m[1] + " 中的任何人都能在此设备上运行会话、从任意会话访问它并向其会话发消息（包括组织 API 密钥）；一切都以你本地的 Git 身份运行"],
    [/^Anyone in (.+) can have Capy click and type here from their own threads$/, m => m[1] + " 中的任何人都可以从自己的会话里让 Capy 在此点击和输入"],
    [/^Stops this (.+) idle-sleeping while a thread is working, lid behavior follows your power settings$/, m => "在有会话工作时阻止这台 " + m[1] + " 进入空闲睡眠，合盖行为遵循你的电源设置"],
    [/^Stops this (.+) sleeping, lid closed included, while a thread is working on AC power$/, m => "在有会话工作且接通电源时阻止这台 " + m[1] + " 睡眠，包括合盖状态"],
    [/^Capy wants to use (.+)$/, m => "Capy 想要使用 " + m[1]],
    [/^Capy wants to control apps on (.+)$/, m => "Capy 想要控制 " + m[1] + " 上的应用"],
    [/^(.+) wants Capy to control apps on (.+)$/, m => m[1] + " 想要 Capy 控制 " + m[2] + " 上的应用"],
    [/^Allow (.+) to message (.+) on (.+) from now on\?$/, m => "允许 " + m[1] + " 今后在 " + m[3] + " 上向" + sub(m[2]) + "发消息？"],
    [/^Let Capy read (.+) on your behalf in this thread\?$/, m => "允许 Capy 在此会话中代表你读取 " + m[1] + "？"],
    [/^Only (.+) in (.+) and its crew$/, m => "仅限 " + m[1] + "（" + m[2] + " 及其队员）"],
    [/^(.+) and its crew, then asks again$/, m => m[1] + " 及其队员，之后会再次询问"],
    [/^(.+) and its crew$/, m => m[1] + " 及其队员"],
    [/^Only (.+) for 15 minutes$/, m => "仅限 " + m[1] + "，15 分钟"],
    [/^Everyone who can see (.+) and its crew$/, m => "所有能看到 " + m[1] + " 及其队员的人"],
    [/^All your threads on (.+)$/, m => "你在 " + m[1] + " 上的所有会话"],
    [/^Waiting for (.+) to allow this on (.+)$/, m => "正在等待 " + m[1] + " 批准在 " + m[2] + " 上执行此操作"],
    [/^Waiting on (.+) to reconnect$/, m => "等待 " + m[1] + " 重新连接"],
    [/^Waiting for (.+) to reconnect$/, m => "等待 " + m[1] + " 重新连接"],
    [/^Waiting for (.+) to connect$/, m => "正在等待 " + m[1] + " 连接"],
    [/^Waiting for (.+) to accept$/, m => "正在等待 " + m[1] + " 接受"],
    [/^Waiting for folders on (.+)$/, m => "正在等待 " + m[1] + " 上的文件夹"],
    [/^Folders linked, waiting for (.+) to reconnect$/, m => "文件夹已关联，正在等待 " + m[1] + " 重新连接"],
    [/^Waiting for (.+)['’]s owner to allow access$/, m => "正在等待 " + m[1] + " 的所有者批准访问"],
    [/^Waiting on checks for #(\d+)$/, m => "正在等待 PR #" + m[1] + " 的检查"],
    [/^(.+)#(\d+) for review and checks$/, m => m[1] + "#" + m[2] + " 等待评审和检查"],
    [/^(.+)#(\d+) for review$/, m => m[1] + "#" + m[2] + " 等待评审"],
    [/^(.+)#(\d+) for checks$/, m => m[1] + "#" + m[2] + " 等待检查"],
    [/^(.+)#(\d+) waiting on checks$/, m => m[1] + "#" + m[2] + " 正在等待检查"],
    [/^(.+)#(\d+) waiting on review$/, m => m[1] + "#" + m[2] + " 正在等待评审"],
    [/^(.+)#(\d+) ready for review$/, m => m[1] + "#" + m[2] + " 待评审"],
    [/^Waiting on you for (.+)$/, m => "等待你处理，已持续 " + m[1]],
    [/^Waiting (?:on|for) review and checks$/, m => "正在等待评审和检查"],
    [/^Waiting (?:on|for) review$/, m => "正在等待评审"],
    [/^Waiting (?:on|for) checks$/, m => "正在等待检查"],
    [/^Waiting on (.+)$/, m => "等待 " + m[1]],
    [/^Waiting for (.+)$/, m => "正在等待 " + m[1]],
    [/^Open the Capy desktop app on (.+) to reconnect$/, m => "在 " + m[1] + " 上打开 Capy 桌面应用以重新连接"],
    [/^(.+) needs to reconnect$/, m => m[1] + " 需要重新连接"],
    [/^Queued since (.+)$/, m => "自 " + (lookup(m[1]) || m[1]) + " 起排队"],
    [/^Prefixes thread numbers, like (.+)$/, m => "为会话编号加前缀，例如 " + m[1]],
    [/^Could not inspect this folder with git rev-parse: (.+)$/, m => "无法用 git rev-parse 检查此文件夹：" + (lookup(m[1]) || m[1])],
    [/^Worktree$/, () => "工作树"],
    [/^Couldn['’]t clone (.+)$/, m => "无法克隆 " + m[1]],
    [/^(.+) was removed from Capy, so this thread can['’]t run on it$/, m => m[1] + " 已从 Capy 中移除，因此此会话无法在它上面运行"],
    [/^Could not clone (.+)$/, m => "无法克隆 " + m[1]],
    [/^Continue on (.+) from checkpoint$/, m => "在 " + m[1] + " 上从检查点继续"],
    [/^Changes made on (.+) after the last cloud checkpoint won['"'"’]t come along$/, m => m[1] + " 上最后一个云端检查点之后的改动不会一并带过去"],
    [/^Continue on (.+)$/, m => "在 " + m[1] + " 上继续"],
    [/^Waiting on installing (.+) via winget$/, m => "正在通过 winget 安装 " + m[1]],
    [/^Waiting on installing (.+)$/, m => "正在安装 " + m[1]],
    [/^Message (.+) from Slack and follow its replies there$/, m => "在 Slack 中给 " + m[1] + " 发消息，并在那里跟进回复"],
    [/^Mention Capy with (.+) in any channel or DM$/, m => "在任何频道或私信中提及 Capy 时带上 " + m[1]],
    [/^Message (.+)$/, m => "给 " + m[1] + " 发消息"],
    [/^Keep awake (\d+)h$/, m => "保持唤醒 " + m[1] + " 小时"],
    [/^Connect (.+) to continue$/, m => "连接 " + sub(m[1]) + " 以继续"],
    [/^Merges (.+) through gh on your device and cannot be undone$/, m => "会通过你设备上的 gh 合并 " + m[1] + "，且无法撤销"],
    [/^Archive (\d+) threads$/, m => "归档 " + m[1] + " 个会话"],
    [/^(\d+) of (\d+) worktrees kept on disk$/, m => "磁盘上保留 " + m[1] + " / " + m[2] + " 个工作树"],
    [/^(\d+) worktrees$/, m => m[1] + " 个工作树"],
    [/^Delete (.+)\?$/, m => "删除 " + sub(m[1]) + "？"],
    [/^Delete (.+)$/, m => "删除 " + sub(m[1])],
    [/^Remove (.+)\?$/, m => "移除 " + sub(m[1]) + "？"],
    [/^Close (.+)$/, m => "关闭 " + sub(m[1])],
    [/^Could not move to (.+)$/, m => "无法移至 " + sub(m[1])],
    [/^Could not restore (.+)$/, m => "无法恢复 " + sub(m[1])],
    [/^Could not remove (.+)$/, m => "无法移除 " + sub(m[1])],
    [/^Model: (.+)$/, m => "模型：" + sub(m[1])],
    [/^(\d{1,2}):(\d{2}) (AM|PM)$/, m => { let h = parseInt(m[1], 10) % 12; if (m[3] === "PM") { h += 12; } return (h < 10 ? "0" : "") + h + ":" + m[2]; }],
    [/^Charged by (.+)$/, m => "由 " + m[1] + " 计费"],
    [/^(\d+) crew threads?$/, m => m[1] + " 个队员会话"],
    [/^What (.+) and its crew follow, and what it keeps for itself$/, m => m[1] + " 及其队员遵守什么规则，哪些留给自己"],
    [/^Tell (.+) a rule in the chat and it writes it here$/, m => "在对话里告诉 " + m[1] + " 一条规则，它会写在这里"],
    [/^To pick up a draggable item, press the space bar\.\s*While dragging, use the arrow keys to move the item\.\s*Press space again to drop the item in its new position, or press escape to cancel\.$/, m => "按空格键拾起可拖动项；拖动时用方向键移动；再按空格放下；按 Esc 取消。"],
    [/^Goals (.+) is working toward, with proof for each step$/, m => m[1] + " 正在推进的目标，每一步都有凭证"],
    [/^Ask (.+) for a goal, then approve its budget$/, m => "向 " + m[1] + " 提一个目标，然后批准它的预算"],
    [/^What (.+) and the crew can spend and run\. Only you can raise them$/, m => m[1] + " 和队员能花多少、能跑什么；只有你能调高"],
    [/^Stops (.+) and the crew when reached$/, m => "达到上限时停止 " + m[1] + " 和队员"],
    [/^(.+) and the crew can use any model enabled for your organization$/, m => m[1] + " 和队员可以使用你的组织已启用的任何模型"],
    [/^Scheduled and triggered runs that report to (.+)$/, m => "定时和触发的运行，结果汇报给 " + m[1]],
    [/^Where (.+) and its crew work, and the accounts they use$/, m => m[1] + " 及其队员在哪里工作，以及它们使用哪些账号"],
    [/^Not enough credits\.?$/, m => "抵扣金不足"],
    [/^Not enough credits for a cloud machine\.?$/, m => "云机器抵扣金不足"],
    [/^Not enough credits for a cloud device\.?$/, m => "云设备抵扣金不足"],
    [/^No credit card required\.?$/, m => "无需信用卡"],
    [/^Turn on (.+)$/, m => "开启" + sub(m[1])],
    [/^Turn off (.+)$/, m => "关闭" + sub(m[1])],
    [/^Unable to (.+)$/, m => { const r = lookup(m[1]) || wordFallback(m[1]); return r && r !== m[1] ? "无法" + r : null; }],
    [/^Can ?not move to the cloud\.?$/, m => "无法移动到云端"],
    [/^Can'?t move to the cloud\.?$/, m => "无法移动到云端"],
    [/^(?:Can ?not|Cannot|Can['’]?t|Couldn['’]?t|Could not)$/i, m => "无法"],
    [/^(?:Can ?not|Cannot|Can['’]?t) (.+)$/i, m => { const r = lookup(m[1]) || wordFallback(m[1]); return r && r !== m[1] ? "无法" + r : null; }],
    [/^(?:Could ?not|Couldn['’]?t) (.+)$/i, m => { const r = lookup(m[1]) || wordFallback(m[1]); return r && r !== m[1] ? "无法" + r : null; }],
    [/^(\d+)% cache hits?$/, m => "缓存命中 " + m[1] + "%"],
    [/^Compact (at|in)$/, m => "压缩阈值"],
    [/^Default is ([\d,]+), up to ([\d,]+) tokens?$/, m => "默认 " + m[1] + "，最高 " + m[2] + " Token"],
    [/^([\d.]+[KMB]?) \/ ([\d.]+[KMB]?) tokens?$/, m => m[1] + " / " + m[2] + " Token"],
    [/^([\d.]+[KMB]?) tokens?$/, m => m[1] + " Token"],
    [/^[Tt]okens?$/, m => "Token"],
    [/^([\d.]+[KMB]?) used( \([\d.]+%\))?$/, m => m[1] + " 已使用" + (m[2] || "")],
    [/^Edit shortcut for (.+)$/, m => "编辑「" + sub(m[1]) + "」快捷键"],
    [/^Actions for (.+)$/, m => "「" + sub(m[1]) + "」的操作"],
    [/^Reorder (.+)$/, m => "调整「" + sub(m[1]) + "」顺序"],
    [/^Threads from (.+), (Desktop app|Slack)$/, m => "来自" + sub(m[1]) + "的会话 · " + sub(m[2])],
    [/^Threads from (.+)$/, m => "来自" + sub(m[1]) + "的会话"],
    [/^(Mentioned you|Failed|Pull request merged|Review finished), (Desktop app|Slack)$/, m => sub(m[1]) + " · " + sub(m[2])],
    [/^(.+) actions$/, m => sub(m[1]) + " 操作"],
    [/^(.+) vs last period$/, m => sub(m[1]) + "，对比上一周期"],
    [/^Email a receipt to (.+) after each payment$/, m => "每次付款后把收据邮件发送至 " + m[1]],
    [/^Everyone at (.+)$/, m => sub(m[1]).replace(/\s+的\s*$/, "") + "全体成员"],
    [/^You in (.+)$/, m => "你在 " + sub(m[1]) + " 中"],
    [/^What Capy sends to (.+)$/, m => "Capy 发送至 " + m[1] + " 的内容"],
    [/^Sent to admins of (.+)$/, m => "发送给 " + sub(m[1]) + " 的管理员"],
    [/^Filter to (.+)$/, m => "仅显示 " + sub(m[1])],
    [/^Share (.+)$/, m => "分享「" + sub(m[1]) + "」"],
    [/^Signed in as (.+?), switch to the account this link was shared with or ask its sender for access$/, m => "当前登录：" + m[1] + "。请切换到该链接分享给的账户，或向发送者申请访问权限"],
    [/^Signed in as (.+)$/, m => "当前登录：" + sub(m[1])],
    [/^Can.?t open this thread$/, m => "无法打开此会话"],
    [/^Invite (.+)$/, m => "邀请" + sub(m[1])],
    [/^Use paid (.+)$/, m => "使用付费版 " + m[1]],
    [/^Worked for (\d+)m (\d+)s$/, m => "工作用时 " + m[1] + " 分 " + m[2] + " 秒"],
    [/^Worked for (.+)$/, m => "工作用时 " + sub(m[1])],
    [/^Switched to (.+)$/, m => "已切换到 " + m[1].split(" · ").map(x => lookup(x) || x).join(" · ")],
    [/^The free (.+) with ads isn't available in your region, use (.+) paid or pick another model$/, m => "带广告的免费模型 " + m[1] + " 在你所在地区不可用；可改用付费版 " + m[2] + "，或选择其他模型"],
    [/^Reviews run on pull requests (.+) authors when the repository and filters allow$/, m => "当仓库与筛选条件允许时，对 " + m[1] + " 创建的拉取请求执行评审"],
    [/^(.+)['’]s workspace$/, m => sub(m[1]) + " 的工作区"],
    [/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), ([A-Z][a-z]{2}) (\d{1,2}), (\d{4}) \((.+)\), (\d+) touches?$/, m => WD[m[1]] + "，" + m[4] + "年" + MO[m[2]] + m[3] + "日（" + m[5] + "），" + m[6] + " 次操作"],
    [/^(\d+)\s*s ago$/, m => m[1] + " 秒前"],
    [/^Folder is outside the reachable folders:?\s*(.*)$/, m => "该文件夹不在可访问范围内：" + (m[1] || "")],
    [/^Show (\d+) deleted$/, m => "显示 " + m[1] + " 个已删除"],
    [/^Show deleted$/, m => "显示已删除"],
    [/^(\d+)\s+unmodified lines?$/, m => m[1] + " 行未改动"],
    [/^(\+?)(\d+)\s+added lines?$/, m => (m[1] || "") + m[2] + " 行新增"],
    [/^(-?)(\d+)\s+removed lines?$/, m => (m[1] || "") + m[2] + " 行删除"],
    [/^(\d+)h (\d+)m$/, m => m[1] + " 小时 " + m[2] + " 分"],
    [/^(\d+)m (\d+)s$/, m => m[1] + " 分 " + m[2] + " 秒"],
    [/^(\d+)h$/, m => m[1] + " 小时"],
    [/^(\d+)m$/, m => m[1] + " 分"],
    [/^(\d+)s$/, m => m[1] + " 秒"],
    [/^(\d+)d$/, m => m[1] + " 天"],
    [/^(\d+)\s*m ago$/, m => m[1] + " 分钟前"],
    [/^(\d+)\s*h ago$/, m => m[1] + " 小时前"],
    [/^(\d+)\s*d ago$/, m => m[1] + " 天前"],
    [/^(\d+)\s*skills?$/, m => m[1] + " 个技能"],
    [/^(\d+)\s*of\s*(\d+)\s*GB$/, m => m[1] + " / " + m[2] + " GB"],
    [/^(\d+)\s*active members?$/, m => m[1] + " 位活跃成员"],
    [/^(\d+)\s*more to unlock$/, m => "还差 " + m[1] + " 次解锁"],
    [/^(\d+)\s*touches? in (\d+) days$/, m => m[1] + " 次操作 / " + m[2] + " 天"],
    [/^(\d+)\s*touches?$/, m => m[1] + " 次操作"],
    [/^(\d+)% read from cache$/, m => m[1] + "% 来自缓存"],
    [/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/, m => (MO[m[1]] ? m[3] + "年" + MO[m[1]] + m[2] + "日" : null)],
    [/^([A-Z][a-z]{2}) (\d{4})$/, m => (MO[m[1]] ? m[2] + "年" + MO[m[1]] : null)],
    [/^([A-Z][a-z]{2}) (\d{1,2})$/, m => (MO[m[1]] ? MO[m[1]] + m[2] + "日" : null)],
    [/^([A-Z][a-z]{2}) (\d{1,2}) – ([A-Z][a-z]{2}) (\d{1,2})$/, m => (MO[m[1]] && MO[m[3]] ? MO[m[1]] + m[2] + "日 – " + MO[m[3]] + m[4] + "日" : null)],
    [/^([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}):(\d{2}) (AM|PM)$/, m => (MO[m[1]] ? MO[m[1]] + m[2] + "日 " + (m[5] === "PM" ? "下午" : "上午") + m[3] + ":" + m[4] : null)],
    [/^(.+), (\d+) touches?$/, m => sub(m[1]) + "，" + m[2] + " 次操作"],
    // 任务活动摘要：Exploring 2 files / Ran 2 searches and 1 check / Read 2 files, running 1 check
    [/^(Exploring|Explored|Reading|Read|Writing|Wrote|Editing|Edited|Running|Ran|Creating|Created|Starting|Started|Stopping|Stopped|Checking|Checked|Listing|Listed|Archiving|Archived|Unarchiving|Unarchived|Fetching|Fetched|Calling|Called|Opening|Opened|Updating|Updated) (\d+) (files?|commands?|search(?:es)?|check(?:s)?|pages?|subagents?|threads?|tools?|operations?|messages?|tests?|PRs?)$/, m => {
      const v = ACT_VERB[m[1]];
      if (!v) { return null; }
      const u = ACT_UNIT[m[3]];
      return u ? v + " " + m[2] + " " + u : null;
    }],
    [/^(Exploring|Explored|Reading|Read|Writing|Wrote|Editing|Edited|Running|Ran|Creating|Created|Starting|Started|Stopping|Stopped|Checking|Checked|Listing|Listed|Archiving|Archived|Unarchiving|Unarchived|Fetching|Fetched|Calling|Called|Opening|Opened|Updating|Updated) (a|an) (file|command|search|check|page|subagent|thread|tool|operation|message|test|PR)$/, m => {
      const v = ACT_VERB[m[1]];
      const u = ACT_UNIT[m[3]];
      return v && u ? v + "一" + u : null;
    }],
    [/^(Running|Ran) (\d+) (search(?:es)?|check(?:s)?)(?: and (\d+) (search(?:es)?|check(?:s)?))?$/, m => {
      let out = ACT_VERB[m[1]] + " " + m[2] + " " + ACT_UNIT[m[3]];
      if (m[4]) { out += "和 " + m[4] + " " + ACT_UNIT[m[5]]; }
      return out;
    }],
    [/^(Reading|Read) (\d+) files?, (running|ran) (?:(\d+) (search(?:es)?|check(?:s)?))(?: and (\d+) (search(?:es)?|check(?:s)?))?$/, m => {
      let out = ACT_VERB[m[1]] + " " + m[2] + " 个文件，" + (m[3] === "running" ? "正在运行" : "已运行");
      if (m[4]) {
        out += " " + m[4] + " " + ACT_UNIT[m[5]];
        if (m[6]) { out += "和 " + m[6] + " " + ACT_UNIT[m[7]]; }
      }
      return out;
    }],
    [/^(Creating|Created) and (starting|started) (\d+) subagents?$/, m => (m[1] === "Creating" ? "正在创建并启动" : "已创建并启动") + " " + m[3] + " 个子智能体"],
    [/^(\d+) dismissed$/, m => m[1] + " 个已忽略"],
    [/^dismissed$/, () => "已忽略"],
    [/^The sign-in service answered (\d+), retry or sign out and sign in again$/, m => "登录服务返回了 " + m[1] + "，请重试或退出后重新登录"],
    // 密钥粘贴对话框：N secrets in this paste / Saving replaces X, Y
    [/^(\d+) secrets in this paste$/, m => "此粘贴内容中有 " + m[1] + " 个密钥"],
    [/^Saving replaces (.+)$/, m => "保存会替换 " + m[1]],
    [/^Matches (.+) in your projects$/, m => "匹配你项目中的 " + m[1]],
    // 插件运行方式与密钥说明（Runs in the cloud with the organization's API key / Stored for the organization…）
    [/^(Runs in the cloud|Runs on each thread's machine(?:, with access to its files)?)(, you sign in with .+| and signs in as you| with your own key|, each member signs in with .+|, each member adds their own key|, signed in for the organization| with the organization's API key)$/, m => {
      const base = m[1] === "Runs in the cloud" ? "在云端运行" : (m[1].indexOf("with access") >= 0 ? "在每个会话的机器上运行，并可访问其文件" : "在每个会话的机器上运行");
      const s = m[2];
      if (s.indexOf(", you sign in with ") === 0) { return base + "，你使用 " + s.replace(", you sign in with ", "") + " 登录"; }
      if (s === " and signs in as you") { return base + "，并以你的身份登录"; }
      if (s === " with your own key") { return base + "，使用你自己的密钥"; }
      if (s.indexOf(", each member signs in with ") === 0) { return base + "，每位成员使用 " + s.replace(", each member signs in with ", "") + " 登录"; }
      if (s === ", each member adds their own key") { return base + "，每位成员添加自己的密钥"; }
      if (s === ", signed in for the organization") { return base + "，以组织身份登录"; }
      return base + "，使用组织的 API 密钥";
    }],
    [/^Stored for (you|the organization) and used by the (.+?) servers?, (nobody else|members) can['’]t read (it|them) back$/, m => "为" + (m[1] === "you" ? "你" : "组织") + "保存，由 " + m[2] + " 服务器使用，" + (m[3] === "members" ? "成员" : "其他人") + "无法读回"],
    // 插件详情页（探索里的插件）
    [/^Set up (.+)$/, m => "配置 " + (lookup(m[1]) || m[1])],
    [/^Switch on (.+)$/, m => "开启 " + (lookup(m[1]) || m[1])],
    [/^Installed in (.+)$/, m => "安装在 " + (lookup(m[1]) || m[1])],
    [/^Needs (.+)$/, m => "需要 " + (lookup(m[1]) || m[1])],
    [/^Signs in to (.+) after Install$/, m => "安装后登录 " + m[1]],
    [/^Connects to (.+)$/, m => "连接到 " + m[1]],
    [/^Could not open (.+)$/, m => "无法打开 " + m[1]],
    [/^Could not install (.+)$/, m => "无法安装 " + m[1]],
    [/^Nothing was installed, fix the (.+) and try again$/, m => "未安装任何内容，请修复 " + (lookup(m[1]) || m[1]) + " 后重试"],
    [/^Suggest an automation: (.+)$/, m => "推荐自动化：" + (lookup(m[1]) || m[1])],
    [/^Could not create (.+)$/, m => "无法创建 " + (lookup(m[1]) || m[1])],
    [/^Signs in with your (.+) account$/, m => "使用你的 " + m[1] + " 账户登录"],
    [/^Signed in to (.+) once for the organization$/, m => "已为组织一次性登录 " + m[1]],
    [/^Each member adds their own (.+) API key$/, m => "每位成员添加自己的 " + m[1] + " API 密钥"],
    [/^Uses the organization's (.+) API key$/, m => "使用组织的 " + m[1] + " API 密钥"],
    [/^(\d+) MCP servers?$/, m => m[1] + " 个 MCP 服务器"],
    [/^(\d+) MCP servers? on each thread's machine$/, m => m[1] + " 个 MCP 服务器（每个会话的机器上）"],
    [/^(\S+) from the marketplace, added (.+)$/, m => m[1] + "，来自市场，添加于 " + (lookup(m[2]) || m[2])],
    [/^by (.+), listed by Capy$/, m => "由 " + m[1] + " 提供，由 Capy 收录"],
    [/^Removed from the marketplace\. Running (.+)$/, m => "已从市场移除。正在运行 " + m[1]],
    [/^Approved (.+)$/, m => "已批准 " + m[1]],
    [/^No longer shared, so it stays on (.+)$/, m => "已不再共享，因此保留在 " + m[1]],
    [/^Turn (.+) off for everyone\?$/, m => "为所有人关闭 " + m[1] + "？"],
    [/^Turn (.+) on for everyone\?$/, m => "为所有人开启 " + m[1] + "？"],
    [/^Stop sharing (.+)\?$/, m => "停止共享 " + m[1] + "？"],
    [/^Could not sync (.+)$/, m => "无法同步 " + m[1]],
    [/^Update keys for (.+)$/, m => "更新 " + m[1] + " 的密钥"],
    // 会话因额度/模型不可用暂停："{code} is held for Capy credits"
    [/^(.+) is held (for Capy credits|on a turned-off connection|after a refused request|on a signed-out subscription|on a rejected key|by organization model policy|because this model is turned off|on a plan with no models Capy can use|because its subscription no longer serves this model|at a usage cap|on a spend limit|on a rate limit|on a usage limit|on model access)$/, m => m[1] + " 已暂停：" + (HOLD_REASON[m[2]] || m[2])],
    [/^Your (\d{4}) in Capy$/, m => "你的 " + m[1] + " · Capy 年度回顾"],
    [/^(.+) stopped: region unsupported$/, m => m[1] + " 已停止：所在地区不支持"],
    [/^(\d+) crew threads are held (for Capy credits|on a turned-off connection|after a refused request|on a signed-out subscription|on a rejected key|by organization model policy|because this model is turned off|on a plan with no models Capy can use|because its subscription no longer serves this model|at a usage cap|on a spend limit|on a rate limit|on a usage limit|on model access)$/, m => "有 " + m[1] + " 个队员会话已暂停：" + (HOLD_REASON[m[2]] || m[2])],
    // 退出 / 托盘退出确认
    [/^Checking for active threads on this (.+)$/, m => "正在检查这台 " + m[1] + " 上的活跃会话"],
    [/^Quitting may interrupt threads running on this (.+)$/, m => "退出可能会中断在这台 " + m[1] + " 上运行的会话"],
    [/^Threads can['’]t use this (.+?)['’]s folders until you reopen Capy$/, m => "在重新打开 Capy 之前，会话无法使用这台 " + m[1] + " 的文件夹"],
    // 环境变量请求卡片：Add DASHSCOPE_API_KEY / Value of DASHSCOPE_API_KEY
    [/^Add ([A-Z][A-Z0-9_]*(?:, ?[A-Z][A-Z0-9_]*)*(?: and [A-Z][A-Z0-9_]*)?)$/, m => "添加 " + m[1]],
    [/^Value of ([A-Za-z0-9_.-]+)$/, m => m[1] + " 的值"]
  ];

  const HOLD_REASON = {
    "for Capy credits": "因 Capy 抵扣金不足",
    "on a turned-off connection": "连接已关闭",
    "after a refused request": "请求被拒绝后",
    "on a signed-out subscription": "订阅已退出登录",
    "on a rejected key": "密钥被拒绝",
    "by organization model policy": "组织模型策略限制",
    "because this model is turned off": "此模型已关闭",
    "on a plan with no models Capy can use": "套餐中没有 Capy 可用的模型",
    "because its subscription no longer serves this model": "订阅不再提供此模型",
    "at a usage cap": "已达用量上限",
    "on a spend limit": "已达花费上限",
    "on a rate limit": "已达速率限制",
    "on a usage limit": "已达用量上限",
    "on model access": "无法使用该模型"
  };
  const ACT_VERB = {
    Exploring: "正在浏览", Explored: "已浏览", Reading: "正在读取", Read: "已读取",
    Writing: "正在写入", Wrote: "已写入", Editing: "正在编辑", Edited: "已编辑",
    Running: "正在运行", Ran: "已运行", Creating: "正在创建", Created: "已创建",
    Starting: "正在启动", Started: "已启动", Stopping: "正在停止", Stopped: "已停止",
    Checking: "正在检查", Checked: "已检查", Listing: "正在列出", Listed: "已列出",
    Archiving: "正在归档", Archived: "已归档", Unarchiving: "正在取消归档", Unarchived: "已取消归档",
    Fetching: "正在获取", Fetched: "已获取", Calling: "正在调用", Called: "已调用",
    Opening: "正在打开", Opened: "已打开", Updating: "正在更新", Updated: "已更新"
  };
  const ACT_UNIT = {
    file: "个文件", files: "个文件", command: "条命令", commands: "条命令",
    search: "次搜索", searches: "次搜索", check: "次检查", checks: "次检查",
    page: "个页面", pages: "个页面", subagent: "个子智能体", subagents: "个子智能体",
    thread: "个会话", threads: "个会话", tool: "个工具", tools: "个工具",
    operation: "个操作", operations: "个操作", message: "条消息", messages: "条消息",
    test: "个测试", tests: "个测试", PR: "个 PR", PRs: "个 PR"
  };

  // 逐词兜底词典：词典未命中整句时，按单词翻译（覆盖各种弹窗/提示）
  const WORD = {
    "add": "添加", "added": "已添加", "apply": "应用", "applied": "已应用", "allow": "允许", "allowed": "允许",
    "archive": "归档", "archived": "已归档", "attach": "附加", "available": "可用", "unavailable": "不可用",
    "back": "返回", "balance": "余额", "bake": "烘焙", "baked": "已烘焙", "beta": "测试版",
    "bill": "账单", "billing": "账单", "bot": "机器人", "bots": "机器人", "branch": "分支", "branches": "分支",
    "build": "构建", "builds": "构建", "built": "已构建", "button": "按钮", "buy": "购买",
    "cancel": "取消", "cancelled": "已取消", "card": "卡片", "change": "更改", "changed": "已更改",
    "check": "检查", "choose": "选择", "claim": "领取", "clear": "清除", "click": "点击",
    "clone": "克隆", "cloned": "已克隆", "close": "关闭", "cloud": "云端", "code": "代码",
    "commit": "提交", "commits": "提交", "complete": "完成", "completed": "已完成", "computer": "电脑",
    "computers": "电脑", "configure": "配置", "configured": "已配置", "confirm": "确认", "confirmed": "已确认",
    "connect": "连接", "connected": "已连接", "contact": "联系", "container": "容器", "containers": "容器",
    "continue": "继续", "copy": "复制", "copied": "已复制", "create": "创建", "created": "已创建",
    "credit": "抵扣金", "credits": "抵扣金", "current": "当前", "custom": "自定义", "cycle": "周期",
    "date": "日期", "day": "天", "days": "天", "delete": "删除", "deleted": "已删除",
    "deploy": "部署", "deployed": "已部署", "description": "说明", "desktop": "桌面", "detail": "详情",
    "details": "详情", "device": "设备", "devices": "设备", "disable": "禁用", "disabled": "已禁用",
    "disconnect": "断开连接", "dismiss": "关闭", "dns": "DNS", "docs": "文档", "documentation": "文档",
    "domain": "域名", "domains": "域名", "done": "完成", "draft": "草稿", "drag": "拖动",
    "drop": "拖放", "duplicate": "复制一份", "duration": "时长", "edit": "编辑", "email": "邮件",
    "emails": "邮件", "enable": "开启", "enabled": "已开启", "enter": "输入", "environment": "环境",
    "error": "错误", "errors": "错误", "event": "事件", "events": "事件", "every": "每",
    "example": "示例", "execute": "执行", "exit": "退出", "experimental": "实验性", "export": "导出",
    "failed": "失败", "failure": "失败", "feature": "功能", "features": "功能", "feedback": "反馈",
    "file": "文件", "files": "文件", "filter": "筛选", "finish": "完成", "folder": "文件夹",
    "folders": "文件夹", "free": "免费", "grant": "授予", "guide": "指南", "help": "帮助",
    "hide": "隐藏", "history": "历史", "hour": "小时", "hours": "小时", "identity": "身份",
    "import": "导入", "inactive": "未启用", "info": "信息", "insert": "插入", "install": "安装",
    "installed": "已安装", "instructions": "指令", "integration": "集成", "integrations": "集成", "invitation": "邀请",
    "invitations": "邀请", "invite": "邀请", "invited": "已邀请", "invoice": "发票", "join": "加入",
    "joined": "已加入", "key": "密钥", "keys": "密钥", "last": "上一个", "layout": "布局",
    "leave": "离开", "limit": "限制", "limits": "限制", "link": "链接", "linked": "已关联",
    "loading": "加载中", "local": "本地", "log": "日志", "login": "登录", "logout": "退出登录",
    "logs": "日志", "machine": "机器", "machines": "机器", "manage": "管理", "manual": "手动",
    "manually": "手动", "member": "成员", "members": "成员", "memory": "记忆", "menu": "菜单",
    "merge": "合并", "merged": "已合并", "message": "消息", "messages": "消息", "method": "方式",
    "metric": "指标", "metrics": "指标", "minute": "分钟", "minutes": "分钟", "model": "模型",
    "models": "模型", "month": "月", "months": "个月", "move": "移动", "moved": "已移动",
    "name": "名称", "need": "需要", "needs": "需要", "new": "新", "next": "下一步",
    "note": "说明", "notes": "说明", "notification": "通知", "notifications": "通知", "number": "数量",
    "ok": "确定", "open": "打开", "optional": "可选", "order": "顺序", "organization": "组织",
    "organizations": "组织", "owner": "所有者", "page": "页面", "paid": "付费版", "password": "密码",
    "passkey": "通行密钥", "passkeys": "通行密钥", "path": "路径", "paths": "路径", "pause": "暂停",
    "payment": "付款", "pending": "待处理", "percent": "百分比", "permission": "权限",
    "permissions": "权限", "personal": "个人", "pick": "选择", "plan": "套餐", "please": "请",
    "policy": "政策", "press": "按", "previous": "上一个", "price": "价格", "pricing": "价格",
    "privacy": "隐私", "private": "私有", "proceed": "继续", "project": "项目", "projects": "项目",
    "provider": "服务商", "public": "公开", "pull": "拉取", "quota": "配额", "range": "范围",
    "rate": "比率", "recommended": "推荐", "record": "记录", "records": "记录", "refresh": "刷新",
    "region": "地区", "reject": "拒绝", "release": "发布", "releases": "发布", "reload": "重新加载",
    "remote": "远程", "remove": "移除", "removed": "已移除", "rename": "重命名", "reply": "回复",
    "repo": "仓库", "repos": "仓库", "repository": "仓库", "repositories": "仓库", "request": "请求",
    "requests": "请求", "required": "必填", "reset": "重置", "restart": "重启", "resume": "恢复",
    "retry": "重试", "revert": "还原", "revoke": "撤销", "review": "评审", "reviews": "评审",
    "reviewer": "评审人", "role": "角色", "roles": "角色", "run": "运行",
    "running": "运行中", "save": "保存", "saved": "已保存", "search": "搜索", "secret": "机密",
    "secrets": "机密", "security": "安全", "select": "选择", "selected": "已选择", "send": "发送",
    "sent": "已发送", "session": "会话", "sessions": "会话", "setting": "设置", "settings": "设置",
    "share": "共享", "show": "显示", "sign": "登录", "size": "规格", "skill": "技能",
    "skills": "技能", "slack": "Slack", "snapshot": "快照", "snapshots": "快照", "sort": "排序",
    "sound": "提示音", "sounds": "提示音", "start": "开始", "started": "已开始", "status": "状态",
    "stop": "停止", "storage": "存储", "submit": "提交", "success": "成功", "summary": "摘要",
    "support": "支持", "sync": "同步", "syncing": "同步中", "system": "系统", "tab": "标签页",
    "tabs": "标签页", "team": "团队", "teams": "团队", "terms": "条款", "theme": "主题",
    "thread": "会话", "threads": "会话", "time": "时间", "timezone": "时区", "tip": "提示",
    "tips": "提示", "title": "标题", "today": "今天", "token": "Token", "tokens": "Token",
    "tomorrow": "明天", "total": "合计", "trial": "试用", "turn": "轮次", "unable": "无法",
    "undo": "撤销", "uninstall": "卸载", "update": "更新", "updated": "已更新", "updates": "更新",
    "upgrade": "升级", "upload": "上传", "usage": "用量", "use": "使用", "used": "已使用",
    "user": "用户", "users": "用户", "using": "使用", "variable": "变量", "variables": "变量",
    "verify": "验证", "verified": "已验证", "verification": "验证", "version": "版本", "view": "查看",
    "volume": "音量", "wait": "等待", "waiting": "等待中", "warning": "警告", "warnings": "警告",
    "web": "网页", "week": "周", "weeks": "周", "window": "窗口", "workspace": "工作区",
    "workspaces": "工作区", "wrong": "出错", "year": "年", "years": "年", "yesterday": "昨天",
    "another": "其他", "anything": "任何内容", "something": "某些内容", "nothing": "无", "someone": "有人",
    "nobody": "无人", "anyone": "任何人", "everyone": "所有人", "may": "可能", "might": "可能",
    "must": "必须", "should": "应", "can": "可以", "cannot": "无法", "could": "可以", "will": "将",
    "would": "将", "does": "会", "did": "已", "has": "有", "have": "有", "had": "有",
    "is": "是", "are": "是", "was": "是", "were": "是", "be": "为", "been": "已",
    "always": "始终", "only": "仅", "also": "也",
    "again": "再次", "already": "已经", "still": "仍", "just": "刚刚", "now": "现在", "soon": "即将",
    "later": "稍后", "before": "之前", "after": "之后", "when": "当", "while": "在……时",
    "if": "如果", "then": "然后", "else": "否则", "because": "因为", "so": "因此", "but": "但",
    "and": "和", "or": "或", "of": "的", "in": "在", "on": "在", "at": "在", "to": "到",
    "from": "来自", "with": "使用", "without": "不使用", "into": "进入", "onto": "到", "for": "用于",
    "by": "由", "about": "关于", "above": "以上", "below": "以下", "over": "超过", "under": "少于",
    "between": "之间", "through": "通过", "per": "每", "each": "每", "both": "两者", "all": "全部",
    "any": "任何", "some": "一些", "more": "更多", "less": "更少", "most": "最多", "other": "其他",
    "others": "其他", "this": "此", "that": "该", "these": "这些", "those": "那些", "it": "它",
    "its": "其", "you": "你", "your": "你的", "we": "我们", "our": "我们的", "they": "他们",
    "their": "他们的", "my": "我的", "me": "我", "here": "此处", "there": "那里", "where": "哪里",
    "why": "为什么", "how": "如何", "what": "什么", "which": "哪个", "who": "谁", "up": "上",
    "down": "下", "out": "出", "once": "一次", "twice": "两次", "first": "第一", "second": "第二",
    "able": "能够", "made": "已", "make": "使", "get": "获取", "got": "已获取", "give": "给予",
    "keep": "保留", "know": "知道", "let": "让", "like": "如", "look": "查看",
    "put": "放置", "see": "查看", "set": "设置", "take": "花费", "think": "认为", "try": "尝试",
    "want": "想要", "work": "工作", "works": "有效", "write": "写入", "read": "读取", "readonly": "只读"
  };
  // 补充常用词（右键菜单、权限、订阅、状态等）
  Object.assign(WORD, {
    "access": "访问", "listed": "列入的", "acts": "处理", "left": "剩余",
    "unread": "未读", "mute": "静音", "muted": "已静音", "unmute": "取消静音", "fork": "派生",
    "forks": "派生", "settle": "归档", "settled": "已归档",
    "unarchive": "取消归档", "pin": "置顶", "pinned": "已置顶", "tags": "标签", "tag": "标签",
    "promote": "升级", "regenerate": "重新生成", "automate": "自动化", "automation": "自动化",
    "automations": "自动化", "unsubscribe": "取消订阅", "subscribe": "订阅", "subscribed": "已订阅",
    "subscription": "订阅", "imported": "已导入",
    "grants": "授权", "granted": "已授予", "deny": "拒绝", "denied": "已拒绝", "approve": "批准",
    "approved": "已批准", "queued": "排队中", "succeeded": "成功", "attempt": "尝试",
    "attempts": "尝试", "exceeded": "已超出", "remaining": "剩余", "expires": "到期",
    "expired": "已过期", "expiry": "到期时间", "modified": "已修改", "owners": "所有者",
    "admin": "管理员", "admins": "管理员", "guest": "访客", "guests": "访客", "scope": "范围",
    "scopes": "范围", "policies": "政策", "rule": "规则", "rules": "规则", "ignore": "忽略",
    "ignored": "已忽略", "include": "包含", "exclude": "排除", "pattern": "匹配规则",
    "patterns": "匹配规则", "filters": "筛选条件", "sorted": "已排序", "group": "分组",
    "grouped": "已分组", "expand": "展开", "collapse": "收起", "expanded": "已展开",
    "collapsed": "已收起", "fullscreen": "全屏", "zoom": "缩放", "scale": "比例",
    "rotate": "旋转", "flip": "翻转", "crop": "裁剪", "attachment": "附件", "attachments": "附件",
    "image": "图片", "images": "图片", "video": "视频", "videos": "视频", "audio": "音频",
    "bytes": "字节", "length": "长度", "width": "宽度", "height": "高度", "color": "颜色",
    "colour": "颜色", "light": "浅色", "dark": "深色", "font": "字体", "fonts": "字体",
    "language": "语言", "languages": "语言", "keyboard": "键盘", "shortcut": "快捷键",
    "shortcuts": "快捷键", "binding": "绑定", "bindings": "绑定", "command": "命令",
    "commands": "命令", "action": "操作", "behavior": "行为", "behaviour": "行为",
    "advanced": "高级", "sidebar": "侧边栏", "panel": "面板", "toolbar": "工具栏",
    "header": "顶部栏", "footer": "底部栏", "content": "内容", "body": "正文",
    "tooltip": "提示", "badge": "标记", "label": "标签名", "labels": "标签", "value": "值",
    "values": "值", "input": "输入框", "output": "输出", "result": "结果", "results": "结果",
    "response": "响应", "progress": "进度", "finished": "已完成", "elapsed": "已用时",
    "estimated": "预计", "estimate": "预估", "average": "平均", "median": "中位数",
    "sum": "合计", "counts": "数量", "maximum": "最大", "minimum": "最小", "max": "最大",
    "min": "最小", "higher": "更高", "lower": "更低", "increase": "增加", "decrease": "减少",
    "increased": "已增加", "decreased": "已减少"
  });
  const KEEP = {
    "capy": 1, "github": 1, "google": 1, "slack": 1, "linear": 1, "vs": 1, "code": 1, "git": 1,
    "api": 1, "aws": 1, "azure": 1, "vault": 1, "claude": 1, "deepseek": 1, "particle": 1, "glm": 1,
    "flash": 1, "peter": 1, "smith": 1, "pw": 1, "peter's": 1, "ghostconvert": 1, "ghos": 1,
    "revyl": 1, "tailscale": 1, "notion": 1, "gruvbox": 1, "catppuccin": 1, "everforest": 1,
    "evernight": 1, "oled": 1, "codex": 1, "firecrawl": 1, "s": 1, "t": 1, "m": 1, "h": 1, "d": 1,
    "jwk": 1, "jwks": 1, "url": 1, "json": 1, "oidc": 1, "openid": 1, "ai": 1, "gpt": 1, "sso": 1,
    "saml": 1, "mcp": 1, "pr": 1, "prs": 1, "ci": 1, "cd": 1, "cli": 1, "sdk": 1, "cpu": 1, "gpu": 1,
    "ram": 1, "ssd": 1, "gb": 1, "mb": 1, "kb": 1, "tb": 1, "am": 1, "pm": 1, "ok": 1
  };
  const WORD_KEYS = Object.keys(WORD).sort((a, b) => b.length - a.length);
  const BAD_CHARS = /[{};=<>|\\]/;
  const NEGATIVE = /\b(?:not|no|never|cannot|can['’]t|couldn['’]t|wouldn['’]t|shouldn['’]t|won['’]t|don['’]t|doesn['’]t|didn['’]t|isn['’]t|aren['’]t|wasn['’]t|weren['’]t|haven['’]t|hasn['’]t|hadn['’]t|none|nothing|nobody|without|unable)\b/i;

  function wordFallback(t) {
    if (t.length > 220) { return null; }
    if (NEGATIVE.test(t)) { return null; }
    if (BAD_CHARS.test(t)) { return null; }
    if (/@|:\/\/|_/.test(t)) { return null; }
    // 连字符标识或路径（如 my-project、/tmp、a/b）是名字/数据，不逐词翻译
    if (/[A-Za-z0-9]-[A-Za-z0-9]/.test(t)) { return null; }
    if (t.indexOf("/") >= 0) { return null; }
    if (/\b(function|const|let|var|return|import|export|async|await)\b/.test(t)) { return null; }
    const toks = t.split(/(\b[A-Za-z][A-Za-z'’]*\b)/);
    let en = 0, hit = 0, keep = 0, bad = 0;
    for (let i = 0; i < toks.length; i++) {
      const tok = toks[i];
      if (!/^[A-Za-z][A-Za-z'’]*$/.test(tok)) { continue; }
      en++;
      const low = tok.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(WORD, low)) { hit++; }
      else if (Object.prototype.hasOwnProperty.call(KEEP, low)) { keep++; }
      else if (tok.length >= 3) { bad++; }
    }
    if (en < 1) { return null; }
    if (en > 8) { return null; }
    if (hit < 1) { return null; }
    // 有未收录的词就不做半英半中的拼接，整句保留原文等补词
    if (bad > 0) { return null; }
    if (en >= 2 && (hit + keep) < en) { return null; }
    // 三词以上的含介词/连词短句语序与中文不同，逐词拼接容易出错，交给模板或整句词典
    if (en >= 3) {
      for (let i = 0; i < toks.length; i++) {
        const tk = toks[i].toLowerCase();
        if (tk === "on" || tk === "in" || tk === "to" || tk === "for" || tk === "of" || tk === "with" || tk === "from" || tk === "at" || tk === "by") { return null; }
      }
    }
    let out = "";
    for (let i = 0; i < toks.length; i++) {
      const tok = toks[i];
      if (!/^[A-Za-z][A-Za-z'’]*$/.test(tok)) { out += tok; continue; }
      const low = tok.toLowerCase();
      let seg;
      if (Object.prototype.hasOwnProperty.call(WORD, low)) { seg = WORD[low]; }
      else { seg = tok; }
      if (seg) {
        if (out && !CJK.test(out.slice(-1)) && !CJK.test(seg.slice(0, 1)) && /[A-Za-z0-9]/.test(out.slice(-1))) { out += " "; }
        out += seg;
      }
    }
    out = out.replace(/\s+([，。；：、])/g, "$1").replace(/\s{2,}/g, " ").trim();
    // 中文之间不留空格：逐词拼接常把 "Manage repository access" 拼成 "管理 仓库 访问"
    out = out.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1");
    if (!CJK.test(out)) { return null; }
    return out;
  }

  function lookup(t) {
    if (has(t)) { return D[t]; }
    for (let i = 0; i < TPL.length; i++) {
      const m = t.match(TPL[i][0]);
      if (m) {
        const r = TPL[i][1](m);
        if (r !== null && r !== undefined) { return r; }
      }
    }
    return null;
  }

  function tr(s) {
    if (!s) { return null; }
    const lead = s.match(/^\s*/)[0];
    const tail = s.match(/\s*$/)[0];
    const t = s.trim().replace(/[\u00a0\u202f\u2007]/g, " ");
    if (!t) { return null; }
    if (CJK.test(t)) {
      // 处理「英文前缀 + 中文内容」的混合标题，如 "Share 项目名"
      const idx = t.search(CJK);
      const pre = t.slice(0, idx).trim();
      if (!pre || !/[A-Za-z]/.test(pre)) { return null; }
      const cand = lookup(t);
      if (cand !== null && cand !== undefined) { return lead + cand + tail; }
      return null;
    }
    let body = lookup(t);
    if (body === null) {
      if (t.indexOf(" | ") > 0) {
        const segs = t.split(" | ").map(x => lookup(x) || x);
        const joined = segs.join(" | ");
        if (joined !== t) { body = joined; }
      } else if (t.indexOf(" · ") > 0) {
        // "PETER · New worktree" 这类用中点拼装的标题，逐段翻译
        const segs = t.split(" · ").map(x => lookup(x) || x);
        const joined = segs.join(" · ");
        if (joined !== t) { body = joined; }
      } else {
        body = wordFallback(t);
      }
    }
    if (body === null) { return null; }
    // 中文之间不留空格：“关闭 设置” / “删除 我的-项目” 这类模板拼接痕
    body = body.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1");
    // 译文以中文结尾时丢掉原文的尾随空格，避免“克隆到这台 电脑”这种缝
    const keepTail = CJK.test(body) && /^\s+$/.test(tail) ? "" : tail;
    return lead + body + keepTail;
  }

  const SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, IFRAME: 1, CANVAS: 1 };

  // 等宽字体判断按元素缓存：每次扫描都要沿祖先链读 getComputedStyle，开销很大
  const MONO_CACHE = new WeakMap();
  function isMonoElement(n) {
    try {
      let mono = MONO_CACHE.get(n);
      if (mono === undefined) {
        mono = /mono|consolas|menlo|courier/i.test(getComputedStyle(n).fontFamily || "");
        MONO_CACHE.set(n, mono);
      }
      return mono;
    } catch (e) { return false; }
  }

  function skipped(el) {
    for (let n = el; n; n = n.parentElement) {
      if (SKIP_TAGS[n.tagName] || n.isContentEditable) { return true; }
      const cls = n.className;
      if (typeof cls === "string" && (cls.indexOf("cm-editor") >= 0 || cls.indexOf("monaco-editor") >= 0 || cls.indexOf("xterm") >= 0)) { return true; }
      // 代码块/行内代码：等宽字体区域一律不译，避免把变量名翻成中文（曾把 attempt 译成 尝试）
      if (isMonoElement(n)) { return true; }
    }
    return false;
  }

  // 记录每个文本节点的英文原文，跨注入实例保存在 window 上，便于词典更新后重译旧节点
  if (!(window.__zhOrig instanceof WeakMap)) {
    try { window.__zhOrig = new WeakMap(); } catch (e) { window.__zhOrig = new Map(); }
  }
  function origOf(node) {
    let base = window.__zhOrig.get(node);
    const cur = node.nodeValue;
    if (base === undefined || base === null) {
      if (cur && !CJK.test(cur)) { window.__zhOrig.set(node, cur); }
      return cur;
    }
    if (cur === base) { return base; }
    if (node.__zhLast === cur) { return base; }
    if (cur && !CJK.test(cur)) { window.__zhOrig.set(node, cur); return cur; }
    if (cur && CJK.test(cur)) {
      window.__zhOrig.delete(node);
      node.__zhLast = cur;
      return cur;
    }
    return base;
  }

  function doText(node) {
    const p = node.parentElement;
    if (!p || skipped(p)) { return; }
    const cur = node.nodeValue;
    // 同一实例内结果未变就跳过；热重载换了代号，所有旧节点都会按新词典重译
    if (node.__zhGen === GEN && node.__zhLast === cur) { return; }
    const base = origOf(node);
    const v = tr(base);
    const next = v !== null ? v : base;
    if (next !== cur) { node.nodeValue = next; }
    node.__zhLast = next;
    node.__zhGen = GEN;
  }

  const ATTRS = ["title", "aria-label", "placeholder", "alt"];
  function doAttrs(el) {
    if (!el.getAttribute) { return; }
    if (!el.__zhOrig) { el.__zhOrig = {}; }
    if (!el.__zhLastAttr) { el.__zhLastAttr = {}; }
    let skipChecked = false;
    let skipHit = false;
    for (let i = 0; i < ATTRS.length; i++) {
      const a = ATTRS[i];
      const v = el.getAttribute(a);
      if (!v) { continue; }
      if (!skipChecked) { skipHit = skipped(el); skipChecked = true; }
      if (skipHit) { return; }
      let base = el.__zhOrig[a];
      const last = el.__zhLastAttr[a];
      if (base === undefined) {
        if (!CJK.test(v)) { el.__zhOrig[a] = v; base = v; }
        else { continue; }
      } else if (v !== base) {
        if (last !== undefined && v === last) {
          // 仍是我们上次写入的译文，继续用原英文作为翻译依据
        } else if (!CJK.test(v)) {
          el.__zhOrig[a] = v; base = v;
        } else {
          delete el.__zhOrig[a]; delete el.__zhLastAttr[a]; continue;
        }
      }
      const nv = tr(base);
      if (nv !== null && nv !== v) { el.setAttribute(a, nv); el.__zhLastAttr[a] = nv; }
      else if (nv === null) {
        if (last !== undefined && v === last && v !== base) { el.setAttribute(a, base); }
        delete el.__zhLastAttr[a];
      }
    }
  }

  // 单次扫描有预算：大页面（长会话）里全量扫描会把主线程卡住；预算用完时排队续扫，避免每次都从顶部重来
  const scanQueue = [];
  let scanTimer = null;
  let mo = null;
  let pollTimer = null;
  function runScanTask(task, budgetMs) {
    const t0 = performance.now();
    task.remaining = false;
    if (task.phase === "attrs") {
      while (task.ai < task.els.length) {
        const el = task.els[task.ai++];
        if (el.isConnected) { doAttrs(el); }
        if ((task.ai & 63) === 0 && performance.now() - t0 > budgetMs) { task.remaining = true; return; }
      }
      if (task.attrsOnly) { task.done = true; return; }
      task.phase = "text";
    }
    if (task.phase === "text") {
      if (!task.texts) {
        const arr = [];
        const tw = document.createTreeWalker(task.root, NodeFilter.SHOW_TEXT, null);
        while (tw.nextNode()) { arr.push(tw.currentNode); }
        task.texts = arr;
      }
      while (task.ti < task.texts.length) {
        const node = task.texts[task.ti++];
        if (node.isConnected) { doText(node); }
        if ((task.ti & 127) === 0 && performance.now() - t0 > budgetMs) { task.remaining = true; return; }
      }
      task.done = true;
    }
  }
  function scheduleScanQueue() {
    if (scanTimer !== null) { return; }
    scanTimer = setTimeout(() => {
      scanTimer = null;
      const task = scanQueue.shift();
      if (!task) { return; }
      try { runScanTask(task, 80); } catch (e) { task.done = true; }
      if (!task.done) { scanQueue.unshift(task); }
      if (scanQueue.length) { scheduleScanQueue(); }
    }, 30);
  }
  function startScanTask(task, budgetMs) {
    try { runScanTask(task, budgetMs); } catch (e) { task.done = true; }
    if (!task.done) { scanQueue.push(task); scheduleScanQueue(); }
  }
  function scan(root, budgetMs) {
    if (!root) { return; }
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) { return; }
    const limit = budgetMs || 180;
    doAttrs(root);
    const task = { root: root, els: root.querySelectorAll("*"), ai: 0, phase: "attrs", texts: null, ti: 0, attrsOnly: false, done: false, remaining: false };
    startScanTask(task, limit);
  }
  function scanAttrs(root, budgetMs) {
    if (!root || root.nodeType !== 1) { return; }
    doAttrs(root);
    const task = { root: root, els: root.querySelectorAll("*"), ai: 0, phase: "attrs", texts: null, ti: 0, attrsOnly: true, done: false, remaining: false };
    startScanTask(task, budgetMs || 120);
  }

  function doTitle() {
    try {
      const t = document.title;
      if (!t) { return; }
      if (window.__zhTitleLast === t) {
        // 当前标题是本脚本写入的译文，改用记住的英文原文重译
      } else if (!CJK.test(t)) {
        window.__zhTitleOrig = t;
      } else if (/[A-Za-z]/.test(t)) {
        // 「英文前缀 + 中文」的混合标题按原文重试
        window.__zhTitleOrig = t;
      } else {
        // 应用自己写入的中文标题，不动
        return;
      }
      const base = window.__zhTitleOrig || t;
      const nt = tr(base);
      if (nt !== null && nt !== t) { document.title = nt; window.__zhTitleLast = nt; }
      else if (nt === null && t !== base) { document.title = base; window.__zhTitleLast = base; }
    } catch (e) {}
  }

  function startZh() {
  try { scan(document.body, 250); } catch (e) {}
  doTitle();

  // 变更批处理：页面初次渲染会一次性插入大量节点，逐个同步扫描是 O(n²)，会冻结界面
  const pendingRoots = new Set();
  let flushTimer = null;
  function flushPending() {
    flushTimer = null;
    const t0 = performance.now();
    const batch = Array.from(pendingRoots);
    pendingRoots.clear();
    for (let i = 0; i < batch.length; i++) {
      const n = batch[i];
      if (performance.now() - t0 > 150) { pendingRoots.add(n); continue; }
      if (n.nodeType === 1) { if (n.tagName !== "SCRIPT" && n.isConnected) { scan(n, 120); } }
      else if (n.nodeType === 3) { doText(n); }
    }
    if (pendingRoots.size) { scheduleFlush(); }
  }
  function scheduleFlush() {
    if (flushTimer === null) { flushTimer = setTimeout(flushPending, 60); }
  }

  mo = new MutationObserver(list => {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.type === "characterData") { doText(m.target); continue; }
      if (m.type === "attributes") { doAttrs(m.target); continue; }
      const added = m.addedNodes;
      for (let j = 0; j < added.length; j++) {
        const n = added[j];
        if (n.nodeType === 1) { if (n.tagName !== "SCRIPT") { pendingRoots.add(n); } }
        else if (n.nodeType === 3) { doText(n); }
      }
    }
    if (pendingRoots.size) { scheduleFlush(); }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  // 兜底重扫：属性与标题始终刷新；文本全量扫描只在页面不大时做，长会话页面靠 MutationObserver 增量处理
  pollTimer = setInterval(() => {
    try {
      if (document.visibilityState !== "visible") { return; }
      doTitle();
    } catch (e) {}
    try {
      if (document.getElementsByTagName("*").length > 15000) { scanAttrs(document.body, 120); }
      else { scan(document.body, 180); }
    } catch (e) {}
  }, 5000);
  // 热重载时先停掉旧实例的观察器、定时器与排队任务，避免两套实例同时改页面
  window.__capyZhTeardown = () => {
    try { if (mo) { mo.disconnect(); } } catch (e) {}
    try { if (pollTimer !== null) { clearInterval(pollTimer); } } catch (e) {}
    try { if (flushTimer !== null) { clearTimeout(flushTimer); flushTimer = null; } } catch (e) {}
    try { if (scanTimer !== null) { clearTimeout(scanTimer); scanTimer = null; } } catch (e) {}
    try { pendingRoots.clear(); } catch (e) {}
    scanQueue.length = 0;
  };
  window.__capyZh = true;
  window.__capyZhVersion = V;
  clearBoot();
  }

  // 等界面真正渲染完再动手：应用启动阶段改 DOM 会干扰 hydration，长会话会一直停在“加载中”
  const startedAt = Date.now();
  function sampleText(limit) {
    const b = document.body;
    if (!b) { return ""; }
    let out = "";
    const tw = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, null);
    while (out.length < limit && tw.nextNode()) {
      const node = tw.currentNode;
      const p = node.parentElement;
      if (p && SKIP_TAGS[p.tagName]) { continue; }
      out += node.nodeValue || "";
    }
    return out;
  }
  function waitReady() {
    let ok = false;
    try {
      const txt = sampleText(600);
      let loading = !!document.querySelector('[role="progressbar"], [aria-busy="true"], [class*="spinner"], [class*="loader"]');
      if (!loading && txt.length < 600 && /(Loading|加载中)/i.test(txt)) { loading = true; }
      if (document.readyState === "complete" && !loading) {
        if (txt.trim().length >= 300) { ok = true; }
        else if (txt.trim().length >= 40 && Date.now() - startedAt > 3000) { ok = true; }
      }
    } catch (e) { ok = false; }
    if (ok || Date.now() - startedAt > 30000) {
      try { startZh(); } catch (e) {
        clearBoot();
        try { console.error("[capy-zh] 注入失败", e); } catch (_) {}
      }
      return;
    }
    setTimeout(waitReady, 400);
  }
  if (isReload) {
    // 热重载：页面早已就绪，不再等启动检测，立即换上新词典重译
    try { startZh(); } catch (e) {
      clearBoot();
      try { console.error("[capy-zh] 热重载失败", e); } catch (_) {}
      return "error";
    }
    return "reloaded";
  }
  try { waitReady(); } catch (e) {
    clearBoot();
    try { console.error("[capy-zh] 注入启动失败", e); } catch (_) {}
    return "error";
  }

  return "installed";
})()
