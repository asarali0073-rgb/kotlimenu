# IAM policy for the EC2 role (least privilege)
Attach this inline policy to the role `KotliMenuEC2Role` (replace BUCKET_NAME):

{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::BUCKET_NAME/*" }
  ]
}

Also attach the AWS managed policy `CloudWatchAgentServerPolicy` so memory metrics can be sent.
Keep "Block all public access" ON for the bucket. The app streams images through /api/media/:id.
