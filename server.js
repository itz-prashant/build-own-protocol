import net from 'node:net'

const clients = []
 const server = net.createServer((socket)=>{

    console.log('Client connected...')

    socket.setEncoding('utf-8')
    socket.authenticated = false
    socket.joined = false
    socket.username = ""

    clients.push = socket
    console.log('New client connected.','Total Client :', clients.length);

    // socket.write('Welcome to CHAT serever!\n')

    socket.on('data', (data)=>{
        const parsedMessage = parseMessage(data)
// console.log("parsed message", JSON.stringify(parsedMessage))
        if(!parsedMessage) {
            console.error('Invalid message format')
            return
        }

        handleMessage(socket, parsedMessage)
    })

    socket.on('end', ()=>{
        console.log('Client disconnected...')
        if (socket.joined) {
            // Broadcast departure if client had joined.
            broadcast(
                createServerMessage(`${socket.username} has left the chat.`, 'LEAVE'),
                socket
            );
        }
        removeClient(socket);
    })

    socket.on('error', (err)=>{
        console.log('Socket Error:', err)
    })

 })

 server.listen(4000, ()=>{
    console.log('Sever running on Port 1337')
 })

 server.on('error', (err)=>{
         console.log('Server Error:', err)
 })

function handleMessage(socket, parsedMessage){
    switch(parsedMessage.command){
        case 'AUTH': 
            handleAuth(socket, parsedMessage)
            break 
        case 'JOIN': 
            handleJoin(socket, parsedMessage)
            break 
        case 'JOIN': 
            handleSend(socket, parsedMessage)
            break 
        case 'LEAVE': 
            handleLeave(socket, parsedMessage)
            break 
    }
}

function handleAuth (socket, parsedMessage){
    const user = parsedMessage.headers['User']
    const token  = parsedMessage.headers['Token']

    if(user && token && token == 'secret'){
        socket.authenticated = true
        socket.username = user

        socket.write(formatResponse('OK', 'AUTH', {'content-length': 0}, ''))
    }else {
        socket.write(
            formatResponse(
                'ERROR',
                'AUTH',
                { Error: 'Authentication failed', 'Content-Length': 0 },
                ''
            )
        );
        // console.log(`Authentication failed for user ${user || 'unknown'}.`);
        socket.end();
    }
}

function handleJoin(socket, message){
    if(!socket.authenticated){
        socket.write(formatResponse('Error', 'JOIN', {Error: 'Not authenticated', 'Content-Length': 0 }, ''))
    }
    if(!socket.joined){
        socket.joined = true
        socket.write(formatResponse('OK', 'JOIN',  { 'Content-Length': 0 }, ''))
        broadCast(createServerMessage(`${socket.username} has joined the chat.`, 'JOIN'), socket)
        // console.log(`User ${socket.username} joined the chat.`);
    }
}

function handleSend(socket, message){
    if(!message.authenticated && !message.joined){
        socket.write(
            formatResponse(
                'ERROR',
                'SEND',
                { Error: 'Not joined or authenticated', 'Content-Length': 0 },
                ''
            )
        );
        return;
    }

    const body = message.body
    const broadcastMsg = formatResponse(
        'MESSAGE',
        'SEND',
        {'content-length': Buffer.byteLength(body, 'utf-8')},
        body,
        socket.username
    )
    broadcastMsg(broadcastMsg, socket)
    // console.log(`Broadcasting message from ${socket.username}: ${body}`);
}

function handleLeave(socket, message){
    if(server.joined){
        socket.joined = false
        socket.write(formatResponse('OK', 'LEAVE', {'content-length': 0},''))
        broadCast(createServerMessage(`${socket.username} has left the chat.`, 'LEAVE'), socket)
         ocket.end();
    }else{
       socket.write(
            formatResponse('ERROR', 'LEAVE', { Error: 'Not in chat', 'Content-Length': 0 }, '')
        ); 
    }
}

function formatResponse(command,responseFor, headers, body, user ){
    const startLine = `CHAT/1.0 ${command}`
    const headerLines = []

    headerLines.push(`Response-For: ${responseFor}`)
    if(user){
        headerLines.push(`User: ${user}`)
    }

    for (const key in headers){
        headerLines.push(`${key}: ${headers[key]}`)
    }

    return `${startLine}\r\n${headerLines.join('\r\n')}\r\n\r\n${body}`
}

function createServerMessage(text, responseFor){
    return formatResponse(
        'MESSAGE',
        responseFor,
        {'content-length': Buffer.byteLength(text, 'utf-8')},
        text,
        'SERVER'
    )
}

function broadCast(message, senderSocket){
    clients.forEach((client)=>{
        if(client !== senderSocket && client.joined){
            client.write(message)
        }
    })
}

function removeClient(socket){
    const index = clients.indexOf(socket)
    if(clients !== -1){
        clients.slice(index, 1)
    }
}

function parseMessage(message){
    // console.log('message', message)

    const parts = message.split('\r\n\r\n')
    if(parts.length < 2) return null

    const headerPart = parts[0]
    const body = parts[1]

    const headerLine = headerPart.split('\r\n')
    // console.log(headerLine) 
    if(headerLine === 0 ) return null

    const firstLine = headerLine[0].split(' ')

    if(firstLine < 2) return null

    const protocolversion = firstLine[0]
    const command = firstLine[1]

    const headers = {}
    let contentLength = 0

    for (let i= 1; i<headerLine.length; i++){
        const lines = headerLine[i]
        const [key, value ]= lines.split(':')
        headers[key] = value.trim()

        if(key.trim().toLowerCase() === 'content-length'){
            contentLength = Number(value.trim())
        }
    }

    // Optional check
    if(body.length !== contentLength){
        console.warn(`Warning: body length ${body.length} does not match content length header`)
    }

    return{protocolversion, command, headers, body}
}  