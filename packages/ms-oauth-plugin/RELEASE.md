# Release Guide

## 1. Choose package name

Current package name:

```json
"name": "@ms-oauth/plugin"
```

If publishing under your own npm scope, change it before publishing:

```json
"name": "@your-scope/ms-oauth-plugin"
```

Also update these fields in `package.json`:

```json
"homepage"
"repository.url"
"bugs.url"
```

## 2. Verify

```bash
npm test
npm pack --dry-run
```

## 3. Login to npm

```bash
npm login
```

For a public scoped package:

```bash
npm publish --access public
```

For a private npm package:

```bash
npm publish
```

## 4. GitHub

Create a GitHub repository and push:

```bash
git init
git add .
git commit -m "chore: initial release"
git branch -M main
git remote add origin git@github.com:YOUR_USER/YOUR_REPO.git
git push -u origin main
```

## 5. Tag release

```bash
git tag v0.1.1
git push origin v0.1.1
```
