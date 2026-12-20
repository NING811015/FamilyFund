# FamilyFund 前端畫面與操作流程圖

> 公開庫架構圖：僅包含純前端畫面與使用者操作流程，不含後端實作、資料表名稱或內部欄位。
> **閱讀順序**：[1. 入口與頁面總覽](#1-入口與頁面總覽) → [2. 請款操作流](#2-請款操作流) ／ [3. 管理操作流](#3-管理操作流)

## 1. 入口與頁面總覽

> 往下分流：[2. 請款操作流](#2-請款操作流) ｜ [3. 管理操作流](#3-管理操作流)

```mermaid
flowchart TD
    Start(["從 LINE 家庭群組開啟"]) --> EnvCheck{"LINE App 內開啟？"}
    EnvCheck -- "否" --> Block["全螢幕提示：<br/>請回 LINE 群組點開"]
    EnvCheck -- "是" --> Home["首頁（第一層看板）<br/>公基金／鳥公款結餘<br/>（總收入／總支出副字）"]

    Home -->|"點任一基金卡"| Detail["第二層明細頁<br/>待核銷・單據預覽・<br/>歷史明細・現行規章"]
    Home -->|"點「請款單」"| ToClaim["↘ 接圖 2：請款操作流"]
    Home -->|"管理人限定<br/>（有待核銷顯示 !）"| ToAdmin["↘ 接圖 3：管理操作流"]

    style ToClaim stroke-dasharray: 5 5
    style ToAdmin stroke-dasharray: 5 5
```

## 2. 請款操作流

> ↩ 承上：[1. 入口與頁面總覽](#1-入口與頁面總覽)

```mermaid
flowchart TD
    FromHome(["↖ 承圖 1：首頁點「請款單」"]) --> Claim["我要請款頁<br/>選基金別（預設公基金）・請款人<br/>上傳單據（≤5 張，自動壓縮）或文字算式"]
    Claim --> Mode{"解析方式"}
    Mode -- "AI 辨識圖片" --> Preview["明細核對頁<br/>拆成兩筆 / 與上筆合併<br/>單筆刪除・對應單據縮圖"]
    Mode -- "明細核對（略過 AI）" --> Preview
    Preview --> Submit["確認送出請款（鎖定防連點）"]
    Submit --> Notify["群組發送通知文字"]

    style FromHome stroke-dasharray: 5 5
```

## 3. 管理操作流

> ↩ 承上：[1. 入口與頁面總覽](#1-入口與頁面總覽)

```mermaid
flowchart TD
    FromHome(["↖ 承圖 1：首頁點「管理頁面」"]) --> Admin["管理頁面"]
    Admin --> A1["核銷撥款<br/>可勾選多位收款人<br/>前端自動分批送出"]
    Admin --> A2["月繳入帳<br/>內建預設配額與重複提醒"]
    Admin --> A3["規章維護與版本沿革"]
    A1 --> Notify["群組發送撥款通知文字"]

    style FromHome stroke-dasharray: 5 5
```
