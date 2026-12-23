"""Exercise the packaged Timeweb CRM against an isolated SQLite database."""
from argparse import ArgumentParser
from base64 import b64decode, b64encode
from contextlib import ExitStack, closing
from pathlib import Path
import hashlib
import json
import os
import re
import socket
import sqlite3
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

parser = ArgumentParser()
parser.add_argument("manifest", type=Path)
parser.add_argument("--root", type=Path, default=Path.cwd())
parser.add_argument("--framework", type=Path)
parser.add_argument("--php", default="php")
parser.add_argument("--browser-check",type=Path)
parser.add_argument("--legacy-schema",action="store_true")
args = parser.parse_args()
files = json.loads(args.manifest.read_text(encoding="utf-8"))
assert "api.php" in files
assert "client/index.html" in files
schema = (args.root / "drizzle/0000_initial.sql").read_text(encoding="utf-8-sig")
migration = "\n".join((args.root / "drizzle" / name).read_text(encoding="utf-8-sig")
    for name in ("0001_os5.sql", "0002_os5_lead_workflow.sql", "0003_os5_maintenance.sql", "0004_os5_documents.sql",
                 "0005_os5_collaboration.sql", "0006_os5_project_board.sql", "0007_os5_deal_access.sql", "0008_os5_document_archive.sql",'0009_os5_inbox.sql','0010_os5_team.sql','0012_renewals.sql','0013_framework_orders.sql'))
router = (args.root / "server/timeweb-index.php").read_bytes()
role_email = {"admin": "owner@example.test", "client": "client@example.test", "unrelated": "other@example.test", "manager":"manager@example.test"}
password = "OS5-test-account-only-2026"

def fixture_pdf(marker):
    text = "%PDF-1.4\n% isolated fixture " + marker + (" " * 32000) + "\n%%EOF\n"
    return b64encode(text.encode()).decode()

with tempfile.TemporaryDirectory(prefix="overtake-os5-qa-") as temporary, ExitStack() as cleanup:
    root = Path(temporary)
    public = root / "public_html"
    private = root / "overtake-private"
    public.mkdir()
    release = private / "releases/0123456789abcdef"
    release.mkdir(parents=True)
    (private / "current").write_text(release.name, encoding="utf-8")
    for name, encoded in files.items():
        if name != "api.php" and name != "client/index.html" and not name.startswith("client/assets/"):
            raise ValueError("Unexpected manifest path")
        target = (release / name).resolve()
        assert target.is_relative_to(release.resolve())
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(b64decode(encoded, validate=True))
    (public / "index.php").write_bytes(router)
    subprocess.run([args.php, "-l", str(release / "api.php")], check=True)
    if args.framework:
        from shutil import copyfile
        from zipfile import ZipFile
        from io import BytesIO
        from xml.etree.ElementTree import fromstring
        (private/"framework").mkdir()
        for kind in ("B2B","B2C"):
            template=f"Enowave_Framework_{kind}_10.27_Universal.docx"
            copyfile(args.framework/template,private/"framework"/template)
    database = private / "data.sqlite"
    with closing(sqlite3.connect(database)) as db, db:
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript(schema)
        db.execute("INSERT INTO content VALUES('public', ?)", (json.dumps({"projects":[],"contacts":{},"prices":{"P26-7":"7000"}}),))
        salt = "synthetic-isolated-qa"
        digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100000).hex()
        for key, email in role_email.items():
            db.execute("INSERT INTO users VALUES(?,?,?,?,?,?,?)",(key, key, email, digest, salt, "admin" if key=="admin" else "client", "2026-11-25"))
        if args.legacy_schema:
            db.executescript((args.root/"drizzle/0001_os5.sql").read_text(encoding="utf8"))
            assert not db.execute("SELECT 1 FROM sqlite_master WHERE name='os5_document_finance'").fetchone()
            migration = ''
        db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
        db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
        assert db.execute("PRAGMA quick_check").fetchone() == ("ok",)
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port=sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    (private / "config.json").write_text(json.dumps({"origin":origin,"os5_enabled":True}),encoding="utf-8")
    mock=root/"mail-test.php"
    mock.write_text(r"""<?php
    namespace PHPMailer\PHPMailer;
    #[\AllowDynamicProperties]
    class PHPMailer {
      public function isSMTP(){}
      public function setFrom($address,$name){$this->from=$address;}
      public function addAddress($to){$this->to=$to;}
      public function isHTML($value){}
      public function send(){
        if($this->to!=='fixture@example.test'||$this->Subject==='Fail')throw new \RuntimeException();
        file_put_contents(__DIR__.'/outbox',json_encode([$this->from,$this->Body,$this->AltBody])."\n",FILE_APPEND);
        return true;
      }
    }""",encoding="utf-8")
    env={k:v for k,v in os.environ.items() if not k.startswith("ENOWAVE_")}
    env.update(ENOWAVE_MAIL_AUTOLOAD=str(mock),ENOWAVE_MAIL_INFO='synthetic',ENOWAVE_MAIL_AGENCY='synthetic',ENOWAVE_MAIL_SITE='synthetic')
    with (root/"server.log").open("w") as log:
        process = subprocess.Popen([args.php,"-S",f"127.0.0.1:{port}","-t",str(public),str(public/"index.php")],stdout=log,stderr=log,env=env)
        def stop():
            if process.poll() is None:
                process.terminate()
                process.wait(timeout=6)
        cleanup.callback(stop)
        def call(path, method="GET", body=None, cookie="", status=200):
            request=urllib.request.Request(origin+path,method=method,
                data=None if body is None else json.dumps(body).encode(),
                headers={"Content-Type":"application/json","Origin":origin,"Cookie":cookie})
            try:
                response=urllib.request.urlopen(request,timeout=4)
            except urllib.error.HTTPError as error:
                response=error
            with response:
                payload=response.read()
                if "json" in response.headers.get("Content-Type",""):
                    payload=json.loads(payload)
                if response.code!=status:
                    raise AssertionError(f"{method} {path}: expected {status}, received {response.code}: {payload}")
                return payload,response.headers
        for retry in range(30):
            try:
                assert call("/api/os5/status")[0] == {"enabled":True}
                break
            except urllib.error.URLError:
                if retry==29: raise
                time.sleep(.1)
        shell,headers=call("/cabinet",status=200)
        assert b'workspace' in shell and b'modal-root' in shell
        assert headers["X-Robots-Tag"]=="noindex, nofollow"
        assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]
        module=re.search(rb'<script type="module"[^>]+src="([^"]+)"',shell)
        bundle,bundle_headers=call(module.group(1).decode())
        assert b'client-portal' in bundle and "javascript" in bundle_headers["Content-Type"]
        call("/api/os5/projects",status=401)
        def login(role):
            _,headers=call("/api/login","POST",{"email":role_email[role],"password":password})
            return headers["Set-Cookie"].split(";")[0]
        owner,client,unrelated,_=map(login,role_email)
        def os5(path,method="GET",body=None,cookie=owner,status=200):
            return call("/api/os5/"+path,method,body,cookie,status)[0]
        preferences={"theme":"dark","accent":"blue","layout":"left","density":"comfortable"}
        os5("preferences","PUT",preferences)
        assert os5("preferences")["preferences"]==preferences
        os5("alert-settings","PUT",{"key":"email_renewals","enabled":True})
        assert os5("alert-settings")["settings"]["email_renewals"] is True
        assert not os5("alert-settings",cookie=client)["settings"]
        os5("profile","PUT",{"name":"Fixture owner","phone":"+7 921 000-12-34","tz":"Europe/Moscow"})
        assert os5("profile")["settings"]["phone"]=="+7 921 000-12-34"
        custom_stage=os5("stages","POST",{"title":"Temporary"},status=201)["id"]
        os5("stages/"+custom_stage,"PUT",{"title":"Renamed"})
        assert any(row["title"]=="Renamed" for row in os5("stages")["items"])
        os5("stages/"+custom_stage,"DELETE",{})
        change={"amount":725000,"previous":700000}
        os5("prices/P26-7","PUT",change,cookie=client,status=403)
        os5("prices/P26-7","PUT",change)
        os5("prices/P26-7","PUT",change,status=409)
        assert next(i for i in os5("prices")["items"] if i["code"]=="P26-7")["minor"]==725000
        os5("prices/P26-7","PUT",{"amount":700000,"previous":725000})
        offer={"name":"New service","scope":"Updated description","groupId":"01","period":"hour","active":False}
        cfg={"previous":700000,"amount":700000,"offer":offer,"revision":0}
        os5("prices/P26-7","PUT",cfg)
        os5("prices/P26-7","PUT",cfg,status=409)
        hidden=next(i for i in os5("prices")["items"] if i["code"]=="P26-7")
        assert hidden["name"]==offer["name"] and not hidden["active"] and hidden["period"]=="hour"
        os5("prices/P26-7","PUT",{**cfg,"revision":1,"offer":{**offer,"period":"once","active":True}})
        partner=os5("partners","POST",{"name":"Test partner","code":"partner-test"},status=201)
        call("/api/leads","POST",{"name":"Invalid","contact":"test@example.test","service":"Test","description":"Invalid promo code","consent":True,"promo":"bad-code"},client,status=400)
        assert not os5("requests")["items"]
        value,_=call("/api/leads","POST",{"name":"Test client","contact":role_email["client"],"service":"Landing",
            "description":"Production flow in an isolated SQLite test","consent":True,"promo":"partner-test"},client)
        source=value["id"]
        req=os5("requests")["items"][0]
        assert req["user_id"]=="client" and req["partner_name"]=="Test partner" and req["consent_recorded"]==1
        customer={"name":"Test client","kind":"person","email":role_email["client"],"address":"Test address"}
        customer_id=os5("clients","POST",customer,status=201)["id"]
        assert os5("clients","POST",customer,status=409)["id"]==customer_id
        os5("clients/"+customer_id,"PUT",{**customer,"name":"Updated client"})
        assert os5("clients/"+customer_id)["client"]["name"]=="Updated client"
        assert os5("clients")["items"][0]["display_number"]==1
        assert os5("partners")["items"][0]["display_number"]==1
        rules_path="partners/"+partner["id"]
        os5(rules_path,"PUT",{"until":"2027-02-30"},status=400)
        os5(rules_path,"PUT",{"until":"2001-01-01","benefit":"QA"})
        assert os5("partners")["items"][0]["rule_benefit"]=="QA"
        sample={"name":"Invalid","contact":"test@example.test","service":"Test","description":"Invalid promo code","consent":True,"promo":"partner-test"}
        call("/api/leads","POST",sample,client,status=400)
        os5(rules_path,"PUT",{"service":"Other"})
        call("/api/leads","POST",sample,client,status=400)
        os5(rules_path,"PUT",{})
        deal=os5("requests/"+source+"/convert","POST",{"clientId":customer_id},status=201)["id"]
        assert os5("requests/"+source+"/convert","POST",{"clientId":customer_id})["id"]==deal
        os5("deals/"+deal+"/stage","POST",{"stageId":"won","version":1},status=409)
        os5("deals/"+deal,"PUT",{"title":"Renamed test deal","version":1})
        os5("deals/"+deal,"PUT",{"title":"Stale edit","version":1},status=409)
        os5("deals/"+deal+"/project","POST",{},status=409)
        os5("users/manager/role","POST",{"role":"manager","basis":"Approved test employee"})
        manager=login("manager")
        os5("org",cookie=manager,status=403)
        assignment={"dealId":deal,"title":"Review","priority":"high","assignee":"manager"}
        task=os5("tasks","POST",assignment,status=201)["id"]
        assert os5("tasks",cookie=manager)["items"][0]["priority"]=="high"
        os5("tasks",cookie=client,status=403)
        os5("tasks/"+task+"/done","POST",{"done":True},cookie=manager)
        os5("tasks/"+task,"PUT",{**assignment,"assignee":"admin"})
        assert not os5("tasks",cookie=manager)["items"]
        os5("tasks/"+task+"/done","POST",{"done":False},cookie=manager,status=404)
        os5("tasks","POST",{**assignment,"assignee":"client"},status=400)
        assert not os5("deals",cookie=manager)["items"]
        lead=os5("requests","POST",{"name":"Lead fixture","contact":"lead@example.test","service":"",
            "description":"","accountId":"","consent":True},status=201)["id"]
        files="/api/leads/"+lead+"/attachments"
        upload={"filename":"brief.pdf","internal":True,"base64":fixture_pdf("internal")}
        record=call(files,"POST",upload,cookie=owner,status=201)[0]["attachment"]
        assert record["internal"] and "base64" not in record
        download="/api/attachments/"+record["id"]
        assert call(files,cookie=owner)[0]["attachments"]==[record]
        call(download,cookie=client,status=404)
        call(download,cookie=manager,status=404)
        call(download,"PUT",{"archived":True},cookie=owner)
        call(download,cookie=owner,status=404)
        call(download,"PUT",{"archived":False},cookie=owner)
        assert call(download,cookie=owner)[0]==b64decode(upload["base64"])
        if args.framework:
            assert os5("framework")["enabled"]
            os5("framework",cookie=client,status=403)
            for kind in ("B2B","B2C"):
                payload={"kind":kind,"contract_number":"TEST-"+kind,"date":"2026-12-23","customer_preamble":"Alpha & Beta","customer_signer":"Example","customer_requisites":"Example\nSecond <Line>"}
                draft=os5("framework/"+lead,"POST",payload)["docx"]
                with ZipFile(BytesIO(b64decode(draft))) as generated, ZipFile(args.framework/f"Enowave_Framework_{kind}_10.27_Universal.docx") as original:
                    assert set(generated.namelist())==set(original.namelist())
                    for member in original.namelist():
                        if member!="word/document.xml":assert generated.read(member)==original.read(member)
                    xml=generated.read("word/document.xml")
                    text="".join(fromstring(xml).itertext())
                    assert "TEST-"+kind in text and "Alpha & Beta" in text and "Second <Line>" in text
        route="requests/"+lead
        os5(route+"/assign","POST",{"userId":"manager","version":0},cookie=client,status=403)
        os5(route+"/assign","POST",{"userId":"manager","version":0})
        os5(route+"/assign","POST",{"userId":"admin","version":1},status=403)
        os5(route+"/stage","POST",{"stageId":"qualified","version":1},cookie=manager)
        assert os5("requests",cookie=manager)["items"][0]["stage"]=="qualified"
        os5(route+"/assign","POST",{"userId":"admin","version":2},cookie=manager)
        assert not os5("requests",cookie=manager)["items"]
        os5(route+"/stage","POST",{"stageId":"closed","version":3},cookie=manager,status=404)
        os5("deals/"+deal+"/assign","POST",{"userId":"manager"})
        assigned=os5("deals",cookie=manager)["items"][0]
        os5("deals/"+deal+"/stage","POST",{"stageId":"contact","version":assigned["version"]},cookie=manager)
        assert os5("overview")["counts"]["received"]==0
        brief=os5("briefs","POST",{"dealId":deal,"scope":"Precisely scoped delivery"},status=201)["id"]
        os5("briefs/"+brief+"/approve","POST",{"basis":"Documented synthetic client approval"})
        quote=os5("quotes","POST",{"briefId":brief,"lines":[{"code":"P26-7","quantity":1,"unitAmount":1}]},status=201)
        assert quote["total"]==700000
        invoice=os5("invoices","POST",{"quoteId":quote["id"]},status=201)["id"]
        path="invoices/"+invoice
        body={"pdf":fixture_pdf("original"),"reviewed":True}
        os5(path+"/issue","POST",body,status=409)
        org={"name":"Test seller","address":"Test address","signatory":"Test signer","bank":"Test bank","tax":"Test-only status",
             "templateApproval":"Synthetic review","bik":"123456789","taxId":"123456789012","account":"12345678901234567890",
             "correspondent":"12345678901234567890","registration":"123456789012345"}
        os5("org","PUT",org,cookie=unrelated,status=403)
        os5("org","PUT",org)
        os5(path+"/issue","POST",body)
        os5(path+"/issue","POST",body,status=409)
        signature=os5(path+"/signed","POST",{"pdf":fixture_pdf("review copy")},status=201)["id"]
        os5("deals/"+deal+"/project","POST",{},status=409)
        os5("signatures/"+signature+"/review","POST",{"bothParties":True,"basis":"Both synthetic signatures reviewed"})
        payment=os5("payments","POST",{"invoiceId":invoice,"reference":"bank-test-1","proof":"Synthetic statement row",
            "amount":700000,"occurredOn":"2026-11-25"},status=201)["id"]
        assert os5("overview")["counts"]["received"]==0
        os5("deals/"+deal+"/project","POST",{},status=409)
        os5("payments/"+payment+"/verify","POST",{"basis":"Statement row checked"})
        project=os5("deals/"+deal+"/project","POST",{},status=201)["id"]
        assert os5("deals/"+deal+"/project","POST",{})["id"]==project
        assert os5("overview")["counts"]["received"]==700000
        os5("projects/"+project,cookie=client,status=404)
        os5("projects/"+project+"/memberships","POST",{"userId":"client","basis":"Representative verified in fixture"})
        plan=os5("maintenance","POST",{"projectId":project,"title":"Website care","monthlyMinutes":120},status=201)["id"]
        assert os5("maintenance",cookie=client)["items"][0]["id"]==plan
        os5("maintenance/"+plan,cookie=client,status=403)
        work={"workedOn":"2024-01-01","minutes":55,"note":"Synthetic maintenance"}
        os5("maintenance/"+plan+"/work","POST",work,cookie=manager,status=201)
        assert os5("maintenance/"+plan)["work"][0]["minutes"]==55
        os5("maintenance/"+plan,"PUT",{"active":False})
        os5("maintenance/"+plan+"/work","POST",work,cookie=manager,status=409)
        view=os5("projects/"+project,cookie=client)
        assert len(view["milestones"])==6 and len(view["documents"])==1
        assert not os5("projects/"+project,cookie=manager)["documents"]
        os5("projects/"+project+"/milestones/1","POST",{},cookie=client,status=409)
        os5("projects/"+project+"/milestones/1","PUT",{})
        os5("projects/"+project+"/milestones/1","POST",{},cookie=client)
        assert os5("projects",cookie=client)["projects"][0]["completed_count"]==1
        support=os5("projects/"+project+"/support","POST",{"kind":"defect","subject":"Defect","body":"Synthetic defect detail"},cookie=client,status=201)["id"]
        os5("support/"+support+"/resolve","POST",{"resolved":True},cookie=client,status=403)
        os5("support/"+support+"/resolve","POST",{"resolved":True},cookie=manager)
        assert os5("projects/"+project,cookie=client)["support"][0]["resolved_at"]
        os5("projects/"+project,cookie=unrelated,status=404)
        call("/api/os5/"+path+"/pdf",cookie=unrelated,status=404)
        pdf,_=call("/api/os5/"+path+"/pdf",cookie=client)
        assert pdf.startswith(b"%PDF-")
        assert len(os5("partners")["items"])==1
        with closing(sqlite3.connect(database)) as db:
            assert not db.execute("PRAGMA foreign_key_check").fetchall()
            assert db.execute("SELECT count(*) FROM os5_projects").fetchone()==(1,)
            assert db.execute("SELECT count(*) FROM os5_tasks WHERE id<>?",(task,)).fetchone()==(1,)
            assert db.execute("SELECT assignee FROM os5_task_details WHERE task_id=?",(task,)).fetchone()==("admin",)
        agreement={"contractNumber":"QA-1","date":"2026-11-25","kind":"B2C","pdf":fixture_pdf("master"),"reviewed":True,"number":"1"}
        first="orders/"+deal
        os5(first+"/link","POST",agreement)
        framework=os5(first)["order"]["framework_id"]
        second_id=os5("deals","POST",{"clientId":customer_id,"title":"Second order"},status=201)["id"]
        second="orders/"+second_id
        os5(second+"/link","POST",{"frameworkId":framework,"number":"1","reviewed":True},status=409)
        os5(second+"/link","POST",{"frameworkId":framework,"number":"2","reviewed":True})
        assert os5(second)["order"]["framework_id"]==framework
        second_brief=os5("briefs","POST",{"dealId":second_id,"scope":"Monthly test delivery"},status=201)["id"]
        os5("briefs/"+second_brief+"/approve","POST",{"basis":"Documented synthetic client approval"})
        quote_body={"briefId":second_brief,"lines":[{"code":"P26-7","quantity":3,"discountBps":1250}]}
        os5("quotes","POST",{**quote_body,"lines":[{"code":"P26-7","quantity":3,"discountBps":10000}]},status=400)
        discounted=os5("quotes","POST",quote_body,status=201)
        assert discounted["total"]==1837500
        invoice2=os5("invoices","POST",{"quoteId":discounted["id"]},status=201)["id"]
        os5("invoices/"+invoice2+"/issue","POST",{"pdf":fixture_pdf("Second invoice"),"reviewed":True})
        os5("prices/P26-7","PUT",{"previous":700000,"amount":730000})
        with closing(sqlite3.connect(database)) as check:
            assert check.execute("SELECT total FROM os5_invoices WHERE id=?",(invoice2,)).fetchone()==(1837500,)
            assert check.execute("SELECT total FROM os5_invoices WHERE id=?",(invoice,)).fetchone()==(700000,)
        act={"invoiceId":invoice,"number":"ACT-1","pdf":fixture_pdf("act"),"reviewed":True}
        os5(second+"/act","POST",act,status=409)
        os5(first+"/act","POST",act)
        os5(first+"/act","POST",act,status=409)
        assert not os5(second)["invoice"]["act"] and os5(first)["invoice"]["act"]=="ACT-1"
        os5(second+"/act","POST",{**act,"invoiceId":invoice2,"number":"ACT-2","pdf":fixture_pdf("unpaid")},status=409)
        os5(first+"/act",cookie=unrelated,status=403)
        os5(first+"/contract",cookie=manager,status=403)
        assert call("/api/os5/"+second+"/contract",cookie=owner)[0]==b64decode(agreement["pdf"])
        direct={"title":"Direct","clientId":customer_id,"ownerId":"manager","requestId":"e903707f-6018-48ec-a5ac-3b9801d6550e","due":"2027-05-01"}
        os5("projects","POST",direct,cookie=client,status=403)
        os5("projects","POST",direct,cookie=manager,status=403)
        direct_id=os5("projects","POST",direct,status=201)["id"]
        assert direct_id==os5("projects","POST",direct,status=201)["id"]
        os5("projects","POST",{**direct,"title":"Conflict"},status=409)
        direct_path="projects/"+direct_id
        os5(direct_path,cookie=unrelated,status=404)
        assert len(os5(direct_path,cookie=manager)["milestones"])==6
        os5(direct_path+"/stage","POST",{"status":"waiting","version":0},cookie=manager)
        os5(direct_path+"/stage","POST",{"status":"paused","version":0},status=409)
        os5(direct_path+"/stage","POST",{"status":"done","version":1},status=409)
        assert next(p for p in os5("projects")["projects"] if p["id"]==direct_id)["board_status"]=="waiting"
        with closing(sqlite3.connect(database)) as db:
            assert db.execute("SELECT deal_id,invoice_id FROM os5_projects WHERE id=?",(direct_id,)).fetchone()==(None,None)
            assert db.execute("SELECT due_on FROM os5_tasks WHERE project_id=?",(direct_id,)).fetchall()==[("2027-05-01",)]
            assert not db.execute("PRAGMA foreign_key_check").fetchall()
        ticket=os5("account-support","POST",{"kind":"question","subject":"Consultation","body":"Test without a project"},cookie=unrelated,status=201)["id"]
        thread="account-support/"+ticket
        assert not os5("account-support",cookie=client)["items"]
        assert os5("account-support")["items"][0]["id"]==ticket
        os5(thread+"/messages",cookie=client,status=404)
        os5(thread+"/messages","POST",{"body":"Forbidden"},cookie=client,status=404)
        os5("account-support",cookie=manager,status=403)
        os5(thread+"/messages","POST",{"body":"Reply"},status=201)
        assert os5(thread+"/messages",cookie=unrelated)["messages"][0]["body"]=="Reply"
        os5(thread+"/resolve","POST",{"resolved":True},cookie=unrelated,status=403)
        os5(thread+"/resolve","POST",{"resolved":True})
        assert os5("account-support",cookie=unrelated)["items"][0]["resolved_at"]
        os5(thread+"/messages","POST",{"body":"Follow up"},cookie=unrelated,status=201)
        assert not os5("account-support")["items"][0]["resolved_at"]
        host=os5("projects/"+project+"/infrastructure","POST",{"kind":"hosting","title":"Example","provider":"Test","renewedUntil":"2027-03-01","payer":"client","location":"agency"},status=201)["id"]
        plan=os5("maintenance","POST",{"projectId":project,"title":"Test plan","monthlyMinutes":120,"starts":"2025-01-01","ends":"2027-12-31","cycle":"quarter","cost":100000},status=201)["id"]
        assert next(r for r in os5("maintenance",cookie=client)["items"] if r["id"]==plan)["cycle"]=="quarter"
        assert not os5("maintenance",cookie=unrelated)["items"]
        work={"workedOn":"2025-02-01","minutes":30,"note":"Test"}
        os5("maintenance/"+plan+"/work","POST",{**work,"workedOn":"2024-01-01"},status=409)
        os5("maintenance/"+plan+"/work","POST",work,status=201)
        os5("maintenance/"+plan,"PUT",{"active":False})
        os5("maintenance/"+plan+"/work","POST",work,status=409)
        os5("maintenance/"+plan,"PUT",{"active":True})
        assert len(os5("maintenance/"+plan)["work"])==1
        renewal={"itemId":host,"start":"2027-03-01","end":"2028-03-01","amount":220000,"pdf":fixture_pdf("renewal")}
        renewal_id=os5("renewals","POST",renewal,status=201)["id"]
        assert renewal_id==os5("renewals","POST",renewal,status=201)["id"]
        os5("renewals","POST",{**renewal,"amount":1},status=409)
        bill="renewals/"+renewal_id
        call("/api/os5/"+bill+"/pdf",cookie=unrelated,status=404)
        assert call("/api/os5/"+bill+"/pdf",cookie=client)[0]==b64decode(renewal["pdf"])
        assert os5("renewals",cookie=client)["items"][0]["verified_at"] is None
        receipt={"amount":220000,"received":True}
        os5(bill+"/verify","POST",receipt,cookie=client,status=403)
        os5(bill+"/verify","POST",{**receipt,"amount":100},status=409)
        os5(bill+"/verify","POST",receipt)
        os5(bill+"/verify","POST",receipt)
        with closing(sqlite3.connect(database)) as db:
            assert db.execute("SELECT renewed_until FROM os5_infrastructure WHERE id=?",(host,)).fetchone()==("2028-03-01",)
            assert db.execute("SELECT count(*) FROM os5_notices WHERE id LIKE ?",(renewal_id+"-%",)).fetchone()==(1,)
            assert db.execute("SELECT count(*) FROM os5_audit WHERE entity_id=? AND action='verified'",(renewal_id,)).fetchone()==(1,)
        empty_id=os5("clients","POST",{**customer,"email":"empty@example.test"},status=201)["id"]
        empty_path="clients/"+empty_id
        os5(empty_path+"/archive","POST",{})
        os5(empty_path+"/restore","POST",{})
        os5(empty_path+"/archive","POST",{})
        archive_stamp=next(r["archived_at"] for r in os5("archive")["items"] if r["id"]==empty_id)
        deletion={"archivedAt":archive_stamp,"confirm":"УДАЛИТЬ"}
        os5(empty_path+"/purge","POST",deletion,cookie=client,status=403)
        os5(empty_path+"/purge","POST",{**deletion,"archivedAt":"old"},status=409)
        os5(empty_path+"/purge","POST",deletion)
        os5("clients/"+customer_id+"/archive","POST",{},status=409)
        for n,box in enumerate(("info","site","agency")):
            path="mailbox/"+box+"/send"
            msg={"to":"fixture@example.test","subject":"Test","message":"<test>","requestId":str(n)*36}
            os5(path,"POST",msg,cookie=client,status=403)
            assert os5(path,"POST",msg)["accepted"]
            assert os5(path,"POST",msg)["accepted"]
            os5(path,"POST",{**msg,"subject":"Changed"},status=409)
        bad_mail={**msg,"subject":"Fail","requestId":"f"*36}
        os5(path,"POST",bad_mail,status=502)
        os5(path,"POST",bad_mail,status=409)
        sent=[json.loads(line) for line in (root/"outbox").read_text().splitlines()]
        assert [m[0] for m in sent]==["info@enowave.ru","site@enowave.ru","enowave@mail.ru"]
        assert all("&lt;test&gt;" in m[1] and m[2]=="<test>" for m in sent)
        os5("outgoing",cookie=manager,status=403)
        assert sorted(m["state"] for m in os5("outgoing")["items"])==["accepted"]*3+["unknown"]
        import struct, zlib
        def chunk(name,data):
            return struct.pack(">I",len(data))+name+data+struct.pack(">I",zlib.crc32(name+data))
        image=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",192,192,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(bytes(577*192),0))+chunk(b"IEND",b"")
        avatar=b64encode(image).decode()
        os5("avatar","PUT",{"image":"abc"},cookie=client,status=400)
        os5("avatar","PUT",{"image":avatar},cookie=client)
        assert os5("profile",cookie=client)["avatar"]==avatar and not os5("profile",cookie=unrelated)["avatar"]
        os5("avatar","PUT",{"image":None},cookie=client)
        assert not os5("profile",cookie=client)["avatar"]
        stats=os5("analytics")["conversion"]
        assert sum(r["launched"] for r in stats)>=1 and all(r["launched"]<=r["converted"]<=r["leads"] for r in stats)
        os5("analytics",cookie=client,status=403)
        if args.browser_check:
            subprocess.run(["node",str(args.browser_check)],input=json.dumps(dict(origin=origin,roles=dict(owner=owner,manager=manager,client=client,unrelated=unrelated))),text=True,check=True,timeout=140)
        stop()
        print("PASS: isolated PHP migration, lead stages and handover, role checks, billing gates, milestone, service resolution and PDF isolation")
