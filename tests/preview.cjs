// Share the same loopback port as guide/local.py.
const port=Number(process.env.XH_PORT ?? 5207)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid XH_PORT')
const url='http://127.0.0.1:'+port+'/'
const folder='scratch/r63-compare'
module.exports={url,folder,dir:folder+'/tour'}
