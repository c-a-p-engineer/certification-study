// Original, curated explanatory concept diagrams. No questions/answer keys are modified.
// Only explicit stable IDs are matched; a distractor mentioning a service never selects a diagram.
export type Tone='neutral'|'good'|'warn';
export type Node={x:number;y:number;w:number;h:number;lines:string[];tone:Tone};
export type Link={points:number[];tone:Tone;dash?:boolean};
export type Label={x:number;y:number;text:string;tone:Tone};
export type Diagram={title:string;summary:string;source:string;nodes:Node[];links:Link[];labels:Label[];height:number;ids:string[]};
const base='https://docs.aws.amazon.com/';
const aws=(path:string)=>base+path;
const n=(x:number,y:number,w:number,h:number,lines:string[],tone:Tone='neutral'):Node=>({x,y,w,h,lines,tone});
const l=(points:number[],tone:Tone='neutral',dash=false):Link=>({points,tone,dash});
const t=(x:number,y:number,text:string,tone:Tone='neutral'):Label=>({x,y,text,tone});
const q=(num:number)=>'saa-'+(num>=91&&num<=99?String(num):String(num).padStart(3,'0'));
const item=(title:string,summary:string,source:string,ids:number[],nodes:Node[],links:Link[],height:number,labels:Label[]=[]):Diagram=>({title,summary,source:aws(source),ids:ids.map(q),nodes,links,labels,height});
const seq=(labels:string[][],tones:Tone[]=[]):{nodes:Node[];links:Link[];height:number}=>{
 const nodes=labels.map((lines,i)=>n(21,9+i*76,258,48,lines,tones[i]));
 const links=nodes.slice(1).map((_,i)=>l([150,57+i*76,150,85+i*76],tones[i+1]));
 return {nodes,links,height:labels.length*76-11};
};
const split=(top:string[],left:string[],right:string[],tones:Tone[]=['neutral','good','good']):{nodes:Node[];links:Link[];height:number}=>({
 nodes:[n(21,9,258,48,top,tones[0]),n(6,111,138,52,left,tones[1]),n(156,111,138,52,right,tones[2])],
 links:[l([150,57,150,82,75,82,75,111],tones[1]),l([150,57,150,82,225,82,225,111],tones[2])],height:173
});
const side=(left:string[][],right:string[][],tones:Tone[]=['neutral','good']):{nodes:Node[];links:Link[];height:number}=>{
 const nodes=[...left.map((lines,i)=>n(6,9+i*77,138,51,lines,tones[0])),...right.map((lines,i)=>n(156,9+i*77,138,51,lines,tones[1]))];
 const links=[...left.slice(1).map((_,i)=>l([75,60+i*77,75,86+i*77],tones[0])),...right.slice(1).map((_,i)=>l([225,60+i*77,225,86+i*77],tones[1]))];
 return {nodes,links,height:Math.max(left.length,right.length)*77-7};
};
const make=(title:string,summary:string,source:string,ids:number[],drawing:ReturnType<typeof seq>,labels:Label[]=[])=>
 item(title,summary,source,ids,drawing.nodes,drawing.links,drawing.height,labels);

export const ANSWER_DIAGRAMS:readonly Diagram[]=[
 item('ALBによる複数AZへの分散','アプリを複数のAZに置き、ALBが正常なターゲットへ新規要求を振り分ける。Auto Scalingは台数維持・増減を担当。状態は共有ストアへ。全ターゲット異常時のALB動作は別途考慮する。','elasticloadbalancing/latest/application/target-group-health-checks.html',[1,91,123,135,260,336],
 [n(75,8,150,38,['利用者']),n(76,69,148,43,['ALB','正常性を確認'],'good'),n(6,171,138,54,['AZ A / EC2','異常：通常は除外'],'warn'),n(156,171,138,54,['AZ B / EC2','正常：処理継続'],'good')],
 [l([150,46,150,69]),l([150,112,150,142,75,142,75,171],'warn',true),l([150,112,150,142,225,142,225,171],'good')],235),
 item('Auto Scaling：台数を維持・増減','Auto Scalingは希望台数を維持し、スケーリングポリシーで需要に応じて増減する。異常なインスタンスを置換可能。初期化中の誤判定に備えてヘルスチェック猶予期間も検討する。','autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html',[15,40,97,140,193],
 [n(21,8,258,46,['Auto Scaling','希望台数・スケール方針']),n(6,108,138,52,['負荷増加','EC2を追加'],'good'),n(156,108,138,52,['EC2異常','正常台へ置換'],'warn')],
 [l([150,54,150,80,75,80,75,108],'good'),l([150,54,150,80,225,80,225,108],'warn')],170),
 make('ALBはHTTPの内容で振り分ける','パス（/api/*など）を使う図の例のほか、api.example.comなどのホスト名もリスナールールの条件にできる。ルール一致時は対象のターゲットグループへ転送する。NLBのTCP/UDP分散とは判断する情報が違う。','elasticloadbalancing/latest/application/listener-rules.html',[42,104,158,215,323],
 split(['ALB：HTTPリスナー'],['TG A','APIサービス'],['TG B','画像サービス']),[t(75,102,'/api/*'),t(225,102,'/assets/*')]),
 make('IAMロールで一時認証情報を取得','EC2のインスタンスプロファイル経由で一時認証情報を取得し、必要なS3操作だけを許可する。アプリに固定のアクセスキーを置かない。','IAM/latest/UserGuide/id_roles_use_switch-role-ec2.html',[2,179],
 seq([['EC2のアプリ'],['IAMロール','一時認証情報'],['S3の必要な操作のみ']],['neutral','good','good'])),
 make('別アカウントへの権限委任','委任先のIAMロールをSTS AssumeRoleで引き受ける。信頼ポリシーと最小権限ポリシーを設定し、第三者の場合は必要に応じてExternal IDで混同代理を防ぐ。','IAM/latest/UserGuide/id_roles_common-scenarios_aws-accounts.html',[81,203,302],
 seq([['外部アカウント'],['STS AssumeRole','信頼ポリシー'],['一時認証情報で','許可された操作のみ']],['neutral','good','good'])),
 make('SCPは権限の上限','メンバーアカウントを対象にした概念例。SCPで許可しても、IAM等による許可がなければ操作できない。明示的Denyは優先される。管理アカウント等には適用除外がある。','organizations/latest/userguide/orgs_manage_policies_scps.html',[12,87,149,206,226],
 side([['SCPの範囲内'],['IAM許可あり'],['実行可能']],[['SCPで禁止'],['IAM許可あり'],['実行不可']],['good','warn'])),
 make('Identity Centerで人のアクセスを統合','企業IdPと連携し、グループと許可セットを対象AWSアカウントへ割り当てる。アカウントごとの長期IAMユーザーを作る必要がなくなる。','singlesignon/latest/userguide/what-is.html',[49,121,147,201,306],
 split(['企業IdP → Identity Center'],['本番アカウント','閲覧許可セット'],['検証アカウント','管理許可セット'])),
 make('SSE-KMSはS3と鍵の両方を認可','SSE-KMSで暗号化されたオブジェクトを読む例。S3 GetObjectの認可に加えKMS Decryptが必要。クロスアカウントではカスタマーマネージドキーと送信側IAM・キーポリシー等の許可を設計する。','AmazonS3/latest/userguide/UsingKMSEncryption.html',[9,151,259,270,343],
 split(['取得リクエスト'],['S3認可','GetObject'],['KMS認可','Decrypt'])),
 item('CloudFrontのエッジキャッシュ','近くのエッジにキャッシュがあればその場で返す。なければオリジンから取得する。TTLとキャッシュキーで鮮度とヒット率を調整する。','AmazonCloudFront/latest/DeveloperGuide/Introduction.html',[3,69,117,125,156,183,214,229,263,317],
 [n(75,8,150,38,['利用者']),n(70,70,160,45,['CloudFront','エッジキャッシュ']),n(6,181,138,48,['ヒット','その場で応答'],'good'),n(156,181,138,48,['ミス','S3等から取得'])],
 [l([150,46,150,70]),l([150,115,150,146,75,146,75,181],'good'),l([150,115,150,146,225,146,225,181])],239,[t(75,170,'保存あり','good'),t(225,170,'保存なし')]),
 item('CloudTrailは操作履歴を記録する','CloudTrail証跡はAWSアカウントの管理イベント等を記録し、S3へ配信できる。S3のGetObjectなどオブジェクト操作は対象のデータイベントを明示設定する。組織証跡・保存先の最小権限・ログ整合性検証を要件に応じて構成する。','awscloudtrail/latest/userguide/cloudtrail-concepts.html',[6,85,142,164,180,234,257,307,333,345],
 [n(6,8,138,44,['AWS API操作','管理イベント']),n(156,8,138,44,['S3 GetObject等','データイベント']),n(45,105,210,45,['CloudTrail','証跡'],'good'),n(45,190,210,44,['監査ログ用S3','集中保管'])],
 [l([75,52,75,76,150,76,150,105]),l([225,52,225,76,150,76,150,105],'good'),l([150,150,150,190],'good')],244,[t(225,65,'要設定','good')]),
 make('WAFとShieldは守る対象が異なる','AWS WAFはHTTP(S)内容・頻度などをルールで評価して、許可・拒否・Count（計測）等を制御する。ShieldはDDoS対策を提供する。両者は補完関係にあり、ALBのTLS・SG制御なども別に構成する。','waf/latest/developerguide/waf-chapter.html',[11,51,82,204,258,271,286,305],
 side([['AWS WAF'],['HTTP(S)検査','Web ACL'],['SQLi等を緩和']],[['AWS Shield'],['DDoS対策'],['大規模通信攻撃を','緩和']],['neutral','neutral'])),
 item('Secrets Managerで資格情報を管理','アプリの固定パスワードを分離し、必要なIAM権限で実行時に秘密を取得する。設定済みのローテーションでDBの資格情報を定期更新する。AWS API用の一時認証情報はIAMロールを使用し、秘密値のキャッシュや接続更新も考慮する。','secretsmanager/latest/userguide/intro.html',[13,83,165,205,237],
 [n(6,8,138,45,['アプリ','IAM許可']),n(156,8,138,45,['Secrets','Manager'],'good'),n(45,135,210,46,['データベース','更新された資格情報'])],
 [l([144,30,156,30],'good'),l([75,53,75,94,75,135]),l([225,53,225,94,225,135],'good',true)],196,[t(69,115,'DBへ接続'),t(226,115,'ローテーション','good')]),
 make('CognitoのユーザープールとIDプール','ユーザープールはサインインの認証とJWT発行。IDプールは信頼されたトークンなどを一時的AWS認証情報に交換する。AWSへの直接アクセスが不要なら両方は必須ではない。','cognito/latest/developerguide/what-is-amazon-cognito.html',[233],
 seq([['利用者がサインイン'],['ユーザープール','JWTを発行'],['必要ならIDプール','一時AWS認証情報']],['neutral','good','good'])),
 make('CloudFront OACでS3を非公開に','CloudFrontからS3オリジンへの認可をOACとバケットポリシーで構成する。S3直接公開を許さない（S3 APIオリジン、Webサイトエンドポイントは対象外）。SSE-KMS使用時はKMSキーポリシーにも必要な許可を設定する。','AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',[89,148,303,346],
 seq([['利用者'],['CloudFront（OAC）','署名されたオリジン要求'],['非公開S3バケット','指定した配信元を許可']],['neutral','good','good'])),
 make('NATを使わないAWS API経路','ゲートウェイ型はS3/DynamoDBへルートテーブルで誘導する。インターフェイス型はENIのプライベートIPへ接続する。Private DNSやセキュリティグループ、認可を必要に応じて構成する。','vpc/latest/privatelink/concepts.html',[10,86,137,141,150,202,225,304,329],
 side([['VPC内アプリ'],['Gateway型','ルートを追加'],['S3 / DynamoDB']],[['VPC内アプリ'],['Interface型','ENIに接続'],['Secrets','Managerなど']],['good','good'])),
 item('ゾーン型NAT GatewayをAZごとに配置','従来のゾーン型（Zonal NAT Gateway）の構成例。各プライベートサブネットは同じAZのNAT Gatewayを既定経路にする。現在はAZを自動拡張するRegional NAT Gatewayもあり、別途比較する。','vpc/latest/userguide/nat-gateway-basics.html',[134,152],
 [n(6,8,138,46,['AZ A','private EC2']),n(156,8,138,46,['AZ B','private EC2']),n(6,91,138,46,['public subnet','NAT GW A'],'good'),n(156,91,138,46,['public subnet','NAT GW B'],'good'),n(45,179,210,46,['Internet Gateway','→ インターネット'])],
 [l([75,54,75,91],'good'),l([225,54,225,91],'good'),l([75,137,75,157,150,157,150,179]),l([225,137,225,157,150,157,150,179])],235),
 make('SGとNACLの戻り通信','SGはENI等のリソース単位、許可ルールのみ、ステートフル。NACLはサブネット境界、許可・拒否、ステートレスで戻り通信も許可（例えば一時ポート）が必要。','vpc/latest/userguide/infrastructure-security.html',[14,33,112,163],
 side([['SG','リソース単位'],['着信を許可'],['応答は自動許可']],[['NACL','サブネット境界'],['着信を許可'],['応答もルール必要']],['good','warn'])),
 make('PrivateLinkで閉域サービスを提供','利用側VPCのインターフェイスエンドポイントと提供側のエンドポイントサービス（通常例：NLB）を接続する。VPC全体のピアリングやインターネット公開は不要。','vpc/latest/privatelink/privatelink-share-your-services.html',[113,187],
 seq([['利用側VPC','Interface Endpoint'],['AWS PrivateLink'],['提供側VPC','NLB → 内部サービス']],['neutral','good','good'])),
 item('RDS Multi-AZと読み取りレプリカ','これは単一スタンバイのMulti-AZ DBインスタンス配置の例。同期スタンバイはフェイルオーバー用で読み取り不可。別のRead Replicaは非同期で、読み取り拡張用（遅延あり）。Multi-AZ DBクラスターではスタンバイも読めるため区別する。','AmazonRDS/latest/UserGuide/USER_ReadRepl.html',[5,7,77,100,153,209,213,265,335],
 [n(21,8,258,49,['アプリ：通常は主DBへ']),n(75,85,150,46,['主DB','読み書き'],'good'),n(6,188,138,55,['別AZの待機DB','読取不可'],'neutral'),n(156,188,138,55,['Read Replica','読み取り専用'],'good')],
 [l([150,57,150,85],'good'),l([150,131,150,154,75,154,75,188]),l([150,131,150,154,225,154,225,188],'good',true)],253,[t(75,178,'同期複製'),t(225,178,'非同期複製')]),
 item('Auroraは接続先で用途を分ける','ライターエンドポイントは現在のプライマリへ、リーダーエンドポイントはレプリカがある場合に新規接続を分散する。クエリ単位で分散するわけではない。別AZのAurora Replicaはフェイルオーバー候補にもなる。','AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.Endpoints.html',[57,92,105,192,279,324],
 [n(6,8,138,42,['書込アプリ']),n(156,8,138,42,['読取アプリ']),n(6,83,138,46,['Writer','Endpoint'],'good'),n(156,83,138,46,['Reader','Endpoint'],'good'),n(6,172,138,47,['主DB','読み書き']),n(156,172,138,47,['レプリカ群','新規接続を分散'])],
 [l([75,50,75,83],'good'),l([225,50,225,83],'good'),l([75,129,75,172],'good'),l([225,129,225,172],'good')],229),
 make('RDS ProxyはDB接続を再利用','短命の多数のクライアント接続を、プールされた少数のDB接続へ集約できる。トランザクションやピン留めの影響もあるため実測する。','AmazonRDS/latest/UserGuide/rds-proxy.html',[194,250,310],
 seq([['多数のLambdaなど','短命の接続が集中'],['RDS Proxy','接続プール'],'RDS データベース'.split('|')],['neutral','good','neutral'])),
 item('Regional EFSを別AZのEC2から共有','Regional EFSで同じファイルシステムを共有する。各AZにマウントターゲットを配置し、許可されたEC2からNFSで接続する。','efs/latest/ug/manage-fs-access-create-delete-mount-targets.html',[23,67,173,216,243,313],
 [n(6,8,138,42,['AZ A / EC2']),n(156,8,138,42,['AZ B / EC2']),n(6,85,138,45,['マウント','ターゲット A']),n(156,85,138,45,['マウント','ターゲット B']),n(45,175,210,50,['Regional EFS','同じ共有ファイル'],'good')],
 [l([75,50,75,85]),l([225,50,225,85]),l([75,130,75,151,150,151,150,175],'good'),l([225,130,225,151,150,151,150,175],'good')],235),
 item('SQSで受付と処理を分離','メッセージをSQSに保持し、ワーカーが取得・処理する。成功後に削除し、可視性タイムアウトを超えると再取得され得る。繰り返し受信した失敗メッセージは設定したDLQへ。重複処理への冪等性が必要。','AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',[17,38,76,98,124,132,143,170,181,207,210,227,239,261,290,309],
 [n(70,8,160,38,['注文API']),n(76,68,148,44,['SQS キュー','一時保管'],'good'),n(6,166,138,50,['ワーカー','取得・処理']),n(156,166,138,50,['DLQ','失敗を隔離'],'warn')],
 [l([150,46,150,68]),l([150,112,150,138,75,138,75,166],'good'),l([150,112,150,138,225,138,225,166],'warn',true)],226,[t(75,158,'受信'),t(225,158,'再受信上限')]),
 item('SNSからSQSへのファンアウト','SNSが各購読キューへ通知し、SQSがサービス別にメッセージを保持する。受信側は独立して処理・再試行できる。','sns/latest/dg/sns-sqs-as-subscriber.html',[94,114,154,241],
 [n(45,8,210,44,['注文イベント → SNS']),n(6,106,138,45,['SQS A','メール用'],'good'),n(156,106,138,45,['SQS B','在庫用'],'good'),n(6,188,138,44,['メール処理']),n(156,188,138,44,['在庫処理'])],
 [l([150,52,150,77,75,77,75,106]),l([150,52,150,77,225,77,225,106]),l([75,151,75,188],'good'),l([225,151,225,188],'good')],242),
 item('Step Functions：成功・再試行・失敗分岐','ワークフローの状態を明示し、Retryで対象エラーの再試行を構成する。再試行しても失敗した場合はCatchで補償処理などに遷移できる。','step-functions/latest/dg/concepts-error-handling.html',[54,190,242,314],
 [n(70,8,160,38,['注文受付']),n(76,69,148,45,['決済タスク']),n(6,181,138,43,['次の処理'],'good'),n(156,181,138,43,['補償処理'],'warn')],
 [l([150,46,150,69]),l([150,114,150,143,75,143,75,181],'good'),l([150,114,150,143,225,143,225,181],'warn'),l([224,91,258,91,258,59,208,59,208,69],'warn',true)],234,[t(256,51,'Retry','warn'),t(75,169,'成功'),t(225,169,'Catch','warn')]),
 item('RTOとRPOを時間軸で覚える','RPOは障害発生前のどこまでデータを戻してよいか、RTOは障害発生後どれだけで復旧すべきか。図の時間幅は概念で、実際の要件は問題文で決まる。','wellarchitected/latest/reliability-pillar/disaster-recovery-dr-objectives.html',[16,55,56,93,168,228,240,262,273],
 [n(6,15,90,55,['最後の','復旧点']),n(105,15,90,55,['障害','発生'],'warn'),n(204,15,90,55,['業務','再開'],'good')],
 [l([51,94,150,94],'warn'),l([150,94,249,94],'good')],163,[t(81,117,'RPO','warn'),t(219,117,'RTO','good'),t(81,143,'許容データ損失'),t(219,143,'許容復旧時間')]),
 make('Route 53のDNSフェイルオーバー','正常時はプライマリ、ヘルスチェックで異常と判定するとセカンダリのDNS応答に切り替える。ALBのエイリアスレコードではターゲット正常性の評価も利用できる。この図はDNS応答の選択でありHTTP通信を中継しない。DNSキャッシュのTTLがあるため即時切替を保証しない。','Route53/latest/DeveloperGuide/dns-failover-configuring.html',[18,191,208,315],
 split(['Route 53（DNS応答）'],['主リージョン','正常：優先'],['待機リージョン','障害時：選択'],['neutral','good','good'])),
 make('DR：待機構成をどう用意するか','パイロットライトは中核だけ常時稼働し復旧時に残りを起動。ウォームスタンバイは縮小した動作可能なシステムが常時稼働し、障害時に拡張する。RPO/RTOと費用の要件で選ぶ。','wellarchitected/latest/framework/rel13-bp02.html',[75,99,115,182],
 side([['パイロット','ライト'],['中核DBなど','一部稼働'],['残りを起動']],[['ウォーム','スタンバイ'],['縮小システム','常時稼働'],['台数・性能を拡張']],['neutral','neutral'])),
 make('S3ストレージクラスの選び方','アクセス頻度・復元時間・取り出し料金・最低保存期間を比較する。Standard-IAは即時アクセス、Glacier Deep Archiveは復元待ちを許容する長期保管向け（標準取り出しは通常12時間以内）。','AmazonS3/latest/userguide/storage-class-intro.html',[8,47,108,139,160,199,252,267,281,298,330],
 side([['Standard-IA'],['低頻度','即時アクセス'],['取り出し料金','確認']],[['Deep Archive'],['長期保管','復元待ちあり'],['最低保存期間','確認']],['neutral','neutral'])),
 make('S3の保存管理：期限とアクセス頻度','Lifecycleは設定した日数で移行・期限切れを実行する。Intelligent-Tieringはアクセス状況に基づく自動階層化。監視料金、128KB未満の自動階層化対象外、任意アーカイブ階層の復元待ちにも注意する。','AmazonS3/latest/userguide/intelligent-tiering-overview.html',[28,31,119,146,175,177,186,220,232,254,284,325,340],
 side([['Lifecycle'],['経過日数','ルールで判断'],['移行／期限切れ']],[['Intelligent-','Tiering'],['アクセス頻度','自動判断'],['階層を移動']],['neutral','good'])),
 item('S3 Versioningで上書き・削除から戻す','同じキーの過去版を保持する例。バージョンIDを指定しない削除は削除マーカーになる。マーカーや過去版を操作して復元できるが、特定バージョンの完全削除はVersioningだけでは防げない。','AmazonS3/latest/userguide/Versioning.html',[19,96,292,316],
 [n(6,11,90,53,['初回','v1']),n(105,11,90,53,['上書き','v2']),n(204,11,90,53,['削除','マーカー'],'warn'),n(40,118,220,53,['S3の過去版','v1・v2を保持'],'good')],
 [l([150,64,150,118],'good'),l([249,64,249,90,221,90,221,118],'warn',true)],184,[t(70,95,'過去の内容を復元','good')]),
 make('S3 Object Lockの2つの保持モード','Object Lockは特定オブジェクトバージョンを保護する。Complianceモードは保持期間中ルートユーザーも保持期間を短縮・削除できない。Governanceモードは特別な権限で回避可能。','AmazonS3/latest/userguide/object-lock.html',[68,236,301],
 side([['Governance'],['通常は変更不可'],['特別な権限で','回避できる']],[['Compliance'],['保持期間中'],['rootも削除不可']],['neutral','good'])),
 make('S3 CRRは別リージョンへ複製','送信元・送信先の両バケットでバージョニングを有効化する。レプリケーションは非同期。必要なIAM権限を設定し、既存オブジェクトは必要に応じてBatch Replicationを使う。','AmazonS3/latest/userguide/replication-requirements.html',[37,133,167,244],
 seq([['リージョンA','S3 / Versioning有効'],['CRR：非同期複製'],['リージョンB','S3 / Versioning有効']],['neutral','good','good'])),
 item('DynamoDBのホットパーティションを避ける','同じキー値に要求を集中させると一部のパーティションが過負荷になり得る。アクセスパターンに合わせて分散しやすいキーや書き込みシャーディングを検討する。図は概念例。','amazondynamodb/latest/developerguide/bp-partition-key-design.html',[136,144,157,184,218,230,264,318,348],
 [n(6,8,138,44,['固定キー','ORDER'],'warn'),n(156,8,138,44,['分散キー','注文IDなど'],'good'),n(6,100,138,44,['１箇所に集中','過負荷'],'warn'),n(156,100,138,44,['複数のキーへ','分散'],'good')],
 [l([75,52,75,100],'warn'),l([225,52,225,100],'good')],175,[t(75,165,'偏りが大きい','warn'),t(225,165,'偏りを抑える','good')]),
 make('DynamoDBの容量モード','需要が予測しにくいならオンデマンドを検討。安定・予測可能ならプロビジョンドとAuto Scalingを含め、実績から費用・性能を比較する。','amazondynamodb/latest/developerguide/on-demand-capacity-mode.html',[120,174,282,300,332],
 side([['予測しにくい'],['オンデマンド'],['リクエスト課金']],[['予測しやすい'],['プロビジョンド'],['容量を設定']],['neutral','neutral'])),
 make('Spotと安定した計算資源','Spotは余剰キャパシティを利用するため中断に備える必要がある。中断可能な処理はチェックポイントや再試行を設計し、常時稼働が必要な部分とは分けて考える。','AWSEC2/latest/UserGuide/using-spot-instances.html',[4,71,118,127,145,185,219,231,266,327],
 side([['停止不可のAPI'],['On-Demand等','安定容量']],[['中断可能バッチ'],['Spot','チェックポイント'],['中断 → 再試行']],['neutral','good'])),
 make('Savings Plansは利用額をコミット','一定時間当たりの利用額を期間契約し、適用対象のコンピューティングに割引を受ける。Compute Savings Plansは柔軟だが、未使用でもコミットメント費用が発生する。','savingsplans/latest/userguide/plan-types.html',[27,106,159,176,200,222,251,268,326,339],
 seq([['過去の利用量を調べる'],['安定する利用額を','時間当たりで約束'],['対象利用に割引','未使用分も費用']],['neutral','good','warn'])),
 make('コストの分析と通知を分ける','有効化したコスト配分タグでチーム別集計を整える。Cost Explorerで傾向を分析し、Budgetsで予算や予測超過の通知を設定する。通知だけでは支出の停止にならない。','cost-management/latest/userguide/what-is-costmanagement.html',[29,30,46,63,80,110,128,178,223,255,283,331],
 split(['コスト配分タグを有効化'],['Cost Explorer','傾向・要因の分析'],['AWS Budgets','予算・通知'])),
 make('AthenaでS3を直接分析する','データを専用DBにロードしなくてもS3上のデータをSQLで分析できる。Parquetなど列指向形式とパーティションを利用すると不要なスキャンを減らせる。','athena/latest/ug/columnar-storage.html',[25,101,196,248,328],
 seq([['SQLで分析したい利用者'],['Amazon Athena','必要な列・範囲を選ぶ'],['S3上のデータ','例：日付別Parquet']],['neutral','good','neutral'])),
 item('S3マルチパートアップロード','大きなファイルをパートに分けて個別に転送でき、失敗したパートは再送できる。すべて成功したらCompleteMultipartUploadで完成する。中止時は不要パートを削除する。','AmazonS3/latest/userguide/mpuoverview.html',[322],
 [n(45,8,210,40,['ファイルを分割']),n(6,100,138,44,['Part A','転送成功'],'good'),n(156,100,138,44,['Part B','失敗→再送'],'warn'),n(45,196,210,44,['全パート成功','S3で結合'],'good')],
 [l([150,48,150,74,75,74,75,100]),l([150,48,150,74,225,74,225,100]),l([75,144,75,170,150,170,150,196],'good'),l([225,144,225,170,150,170,150,196],'good')],250),
];
const byQuestion=new Map<string,Diagram>();
for(const diagram of ANSWER_DIAGRAMS)for(const id of diagram.ids){
 // Each question has at most one deliberately selected focus.
 if(byQuestion.has(id))throw new Error('Duplicate diagram focus: '+id);
 byQuestion.set(id,diagram);
}
export const diagramForQuestion=(id:string)=>byQuestion.get(id);
