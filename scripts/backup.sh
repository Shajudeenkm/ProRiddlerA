#!/bin/bash
# Backup script for Pro Riddler
# Usage: ./scripts/backup.sh "Description of changes" [file1 file2 ...]

set -e

DESC="$1"
shift 1 || true

if [ -z "$DESC" ]; then
  echo "Usage: ./scripts/backup.sh \"Description\" [files...]"
  exit 1
fi

TS=$(date +"%Y-%m-%d-%H-%M-%S")
DATE=$(date +"%Y-%m-%d")
DIR="backups/$DATE/$TS"
mkdir -p "$DIR"

# If files were passed as args, use them; otherwise find modified files
if [ "$#" -gt 0 ]; then
  FILES="$@"
else
  # Get git status for modified files in project
  FILES=$(git diff --name-only . 2>/dev/null | grep -v '^backups/' || true)
  if [ -z "$FILES" ]; then
    # Fallback to key files recently updated if no git diff
    FILES="client/src/Pages/LeaderboardPage.module.scss client/src/Pages/LeaderboardOverall.module.scss client/src/Components/CategoryGrid/CategoryGrid.module.scss client/src/Pages/QuizList.module.scss"
  fi
fi

# Create manifest
mkdir -p "$DIR"
echo '{"timestamp":"'$(date -u +"%Y-%m-%dT%H:%M:%S.000Z")'","sessionId":"'$TS'","changes":[' > "$DIR/MANIFEST.json"

FIRST=true
for FILE in $FILES; do
  if [ -f "$FILE" ]; then
    REL=$(echo "$FILE" | sed 's|^Project/AI/ProRiddler/||' | sed 's|^./||')
    BACKUP="$DIR/$REL.backup"
    mkdir -p "$(dirname "$BACKUP")"
    cp "$FILE" "$BACKUP"

    if [ "$FIRST" = true ]; then FIRST=false; else echo "," >> "$DIR/MANIFEST.json"; fi
    cat >> "$DIR/MANIFEST.json" <<EOF
    {
      "file": "$REL",
      "action": "modified",
      "backup": "$REL.backup"
    }
EOF
  fi
done

echo '],"summary":"'$DESC'"}' >> "$DIR/MANIFEST.json"

# Update master log
cat >> "backups/LOG.md" <<EOF

## [$TS] - $DESC

**Files Changed:**
$(for FILE in $FILES; do if [ -f "$FILE" ]; then echo "- \`$FILE\`"; fi; done)

**Reason:** $DESC

**Timestamp:** $(date)

EOF

echo "✅ Backup created: $DIR"