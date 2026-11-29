import { spawnSync } from 'node:child_process';
for(const flavor of ['student','admin']){
 const project=process.env[`${flavor.toUpperCase()}_PROJECT_ID`];if(!project||!process.env.VERCEL_ORG_ID||!process.env.VERCEL_TOKEN)throw Error('Vercel setup missing');
 const result=spawnSync('npx',['--yes','vercel@49.1.2','deploy','--prod','--yes','--token',process.env.VERCEL_TOKEN],{cwd:`dist/${flavor}`,stdio:'inherit',env:{...process.env,VERCEL_PROJECT_ID:project}});if(result.status!==0)throw Error(`${flavor} deployment failed`);
}
