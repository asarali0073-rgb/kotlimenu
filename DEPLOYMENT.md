# KotliMenu: AWS deployment guide (EC2 + RDS + S3 + CloudWatch)

Use ONE region for everything. Mumbai (`ap-south-1`) is closest to Pakistan. Take a screenshot at every step for the report.

## 1. S3 bucket (menu images)
S3 > Create bucket > `kotlimenu-menus-<yourname>` > region `ap-south-1` > keep **Block all public access = ON** > Create.

## 2. IAM role for the server (no keys in code)
IAM > Roles > Create role > AWS service > **EC2**. Attach `CloudWatchAgentServerPolicy`, then an inline policy from `deploy/s3-bucket-policy-notes.md` (replace BUCKET_NAME). Name: `KotliMenuEC2Role`.

## 3. Security groups (firewall)
- **kotlimenu-web-sg**: inbound `22` from **My IP only**, `80` and `443` from anywhere. Ports 3000 and 4001 to 4004 stay CLOSED (internal Docker network only).
- **kotlimenu-db-sg**: inbound `5432` with source = **kotlimenu-web-sg**.

## 4. RDS PostgreSQL
RDS > Create database > PostgreSQL 16 > **Free tier** > `db.t3.micro`/`db.t4g.micro` > identifier `kotlimenu-db`, user `kotliadmin`, set password > Public access **No** > security group `kotlimenu-db-sg` > Additional configuration > Initial database name `kotlimenu` > keep automated backups ON. Copy the endpoint.

## 5. EC2 virtual machine
EC2 > Launch instance > Ubuntu 24.04 > **t3.small (2 GB RAM) recommended** (6 containers; t3.micro works only with the swap file from the setup script and is slow to build) > 20 GB storage > key pair (download `.pem`) > security group `kotlimenu-web-sg` > Advanced > IAM instance profile `KotliMenuEC2Role`. Then allocate and attach an **Elastic IP**.

## 6. Prepare the server
```bash
chmod 400 your-key.pem
scp -i your-key.pem kotlimenu.zip ubuntu@<ELASTIC_IP>:~
ssh -i your-key.pem ubuntu@<ELASTIC_IP>
unzip kotlimenu.zip && cd kotlimenu-ms        # folder inside the zip
bash deploy/ec2-setup.sh            # installs Docker + swap; then log out and log in again
```

## 7. Configure and run
```bash
cp .env.example .env
nano .env     # un-comment and fill: DATABASE_URL (RDS endpoint), S3_BUCKET, AWS_REGION, JWT_SECRET, INTERNAL_TOKEN, ADMIN_EMAIL, ADMIN_PASSWORD
              # generate secrets with: openssl rand -hex 32
              # leave AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY empty (IAM role is used)
docker compose up -d --build
docker compose ps                    # all 6 containers should be "healthy"
docker compose logs -f menu-service
```
Open `http://<ELASTIC_IP>/login`. Check health at `http://<ELASTIC_IP>/api/health` and `/api/health/menus` etc.
Update later: upload new code and run `docker compose up -d --build`.

## 8. CloudWatch monitoring
CPU, status checks and network are under **EC2 > Monitoring** and **CloudWatch > Metrics**. For **memory**:
```bash
wget https://amazoncloudwatch-agent.s3.amazonaws.com/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb
sudo cp deploy/cloudwatch-agent-config.json /opt/aws/amazon-cloudwatch-agent/etc/config.json
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -c file:/opt/aws/amazon-cloudwatch-agent/etc/config.json -s
```
Create a **dashboard** (CPUUtilization, mem_used_percent, StatusCheckFailed) and **alarms** (CPU > 80 %, StatusCheckFailed >= 1) with an **SNS email**. Application health = `/api/health` plus the four `/api/health/<service>` endpoints.

## 9. HTTPS (needs a domain)
Point an `A` record at the Elastic IP, then:
```bash
docker compose stop gateway
sudo apt-get install -y certbot
sudo certbot certonly --standalone -d YOUR_DOMAIN
cp nginx/https.conf.example nginx/default.conf     # replace YOUR_DOMAIN inside it
# in .env set COOKIE_SECURE="true"
docker compose up -d --build
```
No domain? Demo over HTTP and explain the HTTPS plan, or terminate HTTPS on an ALB with an ACM certificate.

## 10. Final demo checklist (from the PDF)
1. Open public URL > log in.
2. Add **ABC Restaurant** > shows `REST001`.
3. Upload menu 1 > open `/display/REST001` on another device.
4. Upload menu 2 > display changes **without refresh**.
5. Show EC2, RDS, S3 objects (`menus/REST001/`), security groups.
6. Show `docker compose ps` (6 containers), `docker logs kotlimenu-menu`, CloudWatch dashboard/alarms.
7. **Microservices demo:** `docker stop kotlimenu-notification` > upload still works and the display still updates through the 10 s polling fallback. `docker stop kotlimenu-menu` > the dashboard shows "menu-service not responding" while login and restaurant management keep working. Start them again with `docker start`.

## Advanced extras
- **Load balancer + multi-instance:** make an AMI of the working EC2, launch a 2nd instance, create an **ALB** (health check `/api/health`) and put both behind it. Events travel over the shared RDS, so displays on either instance still update.
- **Auto Scaling Group** from a launch template (target: average CPU 60 %).
- **Backup & recovery:** RDS manual snapshot > "Restore snapshot".
- **CI/CD:** GitHub Actions that SSH into EC2 and runs `docker compose up -d --build`.

## Cost control
ALB, extra instances, Multi-AZ and NAT gateways are not free. Create them only for the demo, then delete. Set an AWS Budget alert.

## Report mapping
| Requirement | Evidence |
|---|---|
| VM + OS + Nginx + public URL | EC2 console, `nginx/default.conf`, browser |
| Cloud database | RDS console, `services/common/store.js` (tables), RDS console |
| Object storage | S3 objects, `services/menu-service/storage.js (S3 client)` |
| REST API | README API table |
| Docker | `services/*/Dockerfile`, `web/Dockerfile`, `docker-compose.yml`, `docker compose ps` |
| Automatic updates | `services/notification-service/index.js`, `web/components/DisplayClient.jsx` |
| Microservices | Architecture section in README, 4 services + gateway |
| Networking & security | Security groups, IAM role, JWT + bcrypt, internal token, login rate limit, HTTPS |
| Monitoring | CloudWatch dashboard + alarms |
