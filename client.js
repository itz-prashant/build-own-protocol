import readline from 'node:readline/promises'
import net from 'node:net'

const HOST = 'localhost'
const PORT = 4000

async function startChat(){

    const rl = readline.createInterface({input:process.stdin, output: process.stdout, prompt: '>'})

    // Open a TCP connection
    const client =  net.createConnection({
        host:HOST,
        port:PORT
    }, ()=>{
        console.log('Connected to the server...')
    })

    // Get username
    const username =await rl.question('Enter username: ')

    // Get token
    const token = await rl.question('Enter your token: ')

    const authCommand = buildCommand('AUTH', {User: username, Token: token, 'content-length': 0},'')

    client.write(authCommand)

    client.on('data', (data)=>{
        console.log(data.toString())
    })
}

function buildCommand(command, headers, body){
    const startLine = `CHAT/1.0 ${command}`
    const headerLines = []

    for (const key in headers){
        const header = `${key}:${headers[key]}`
        headerLines.push(header)
    }

    return `${startLine}\r\n${headerLines.join('\r\n')}\r\n\r\n${body}`
}

startChat()