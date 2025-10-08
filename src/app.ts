import { join } from 'path'
import { createBot, createProvider, createFlow, addKeyword, utils } from '@builderbot/bot'
import { MemoryDB as Database } from '@builderbot/bot'
import { BaileysProvider as Provider } from '@builderbot/provider-baileys'
import axios from 'axios'
import * as chrono from 'chrono-node'

const PORT = process.env.PORT ?? 3008

// URL de tu Google Apps Script
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbylXw3tlAc4_mMRPIZ2SrCVhZi42Fxt5PHE0J0YTXKZCF1dVYWSukOORlsaLxvdEUc/exec'

// Función para obtener fecha actual en Bolivia (UTC-4)
const getBoliviaTime = (): Date => {
    const now = new Date()
    // Bolivia está en UTC-4, así que restamos 4 horas de UTC
    return new Date(now.getTime())
}
console.log('Hora actual en Bolivia:', getBoliviaTime().toLocaleString('es-ES'))

// Función para parsear fecha y hora con lenguaje natural
const parseDateTime = (input: string): { success: boolean; date?: Date; message?: string } => {
    try {
        const boliviaTime = getBoliviaTime()
        
        // Usar chrono en español con referencia a hora de Bolivia
        const results = chrono.es.parse(input, boliviaTime)
        
        if (results.length === 0) {
            return { 
                success: false, 
                message: 'No pude entender la fecha y hora.\n\n📝 Ejemplos válidos:\n• "hoy a las 6 PM"\n• "mañana a las 2:30 de la tarde"\n• "el lunes a las 10 AM"' 
            }
        }
        
        const parsedDate = results[0].start.date()
        
        // Verificar que la fecha no sea en el pasado (margen de 15 minutos)
        const fifteenMinutesFromNow = new Date(boliviaTime.getTime() + (15 * 60 * 1000))
        if (parsedDate <= fifteenMinutesFromNow) {
            const currentTime = boliviaTime.toLocaleString('es-ES', {
                day: '2-digit',
                month: '2-digit', 
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
            return { 
                success: false, 
                message: `❌ No puedes agendar una cita en el pasado o muy próxima.\n\n⏰ Hora actual: ${currentTime}\n💡 Intenta con al menos 15 minutos de anticipación.` 
            }
        }
        
        // Verificar horario laboral (8 AM - 6 PM)
        const hour = parsedDate.getHours()
        if (hour < 8 || hour >= 18) {
            return { 
                success: false, 
                message: '🕰️ Solo puedes agendar citas en horario laboral:\n📅 Lunes a Viernes: 8:00 AM - 6:00 PM' 
            }
        }
        
        // Verificar que no sea fin de semana
        const dayOfWeek = parsedDate.getDay()
        if (dayOfWeek === 0 || dayOfWeek === 6) {
            return { 
                success: false, 
                message: '📅 No se pueden agendar citas los fines de semana.\n🗓️ Elige un día de lunes a viernes.' 
            }
        }
        
        return { success: true, date: parsedDate }
        
    } catch (error) {
        console.error('Error parsing date:', error)
        return { 
            success: false, 
            message: 'Error al procesar la fecha. Intenta ser más específico.' 
        }
    }
}

// Función helper para validar email
const isValidEmail = (email: string): boolean => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return regex.test(email)
}

// Función helper para hacer llamadas a la API
const callGoogleScript = async (data: any): Promise<any> => {
    try {
        const response = await axios.post(GOOGLE_SCRIPT_URL, data, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 30000
        })
        return response.data
    } catch (error) {
        console.error('Error en llamada API:', error.message)
        throw error
    }
}

// Función para formatear fecha de manera amigable
const formatFriendlyDate = (date: Date): string => {
    const options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }
    return date.toLocaleDateString('es-ES', options)
}

// Flujo principal de bienvenida
const welcomeFlow = addKeyword<Provider, Database>(['hi', 'hello', 'hola', 'inicio', 'start'])
    .addAnswer(`🙌 ¡Hola! Bienvenido a nuestro sistema de reservas inteligente`)
    .addAnswer([
        '¿Qué puedes hacer?',
        '📅 Escribe *reserva* para agendar una cita',
        '❓ Escribe *ayuda* para ver ejemplos',
        '',
        '💡 *Tip*: Puedes decir "hoy a las 6 PM" o "mañana a las 10 AM"'
    ])

// Flujo step 1: Obtener fecha y hora
const reservaFlow = addKeyword<Provider, Database>(['reserva', 'cita', 'agendar'])
    .addAnswer([
        '📅 ¡Perfecto! Vamos a agendar tu cita.',
        '',
        '⏰ ¿Cuándo quieres la cita?',
        '',
        '📝 Ejemplos válidos:',
        '• "hoy a las 5 PM"',
        '• "mañana a las 2:30 de la tarde"', 
        '• "el lunes a las 10 AM"',
        '• "el miércoles a las 3 PM"',
        '',
        `🕐 Hora actual: ${getBoliviaTime().toLocaleString('es-ES')}`,
        '⚠️ Horario laboral: Lunes a Viernes, 8 AM - 6 PM'
    ], { capture: true }, async (ctx, { flowDynamic, state, gotoFlow }) => {
        const input = ctx.body.trim()
        
        if (['cancelar', 'salir', 'no'].includes(input.toLowerCase())) {
            await flowDynamic('❌ Proceso cancelado. Escribe *reserva* para intentar de nuevo.')
            await state.clear()
            return
        }
        
        const parseResult = parseDateTime(input)
        
        if (!parseResult.success) {
            await flowDynamic(parseResult.message!)
            await flowDynamic('Por favor, intenta de nuevo con una fecha y hora válida.')
            await state.clear()
            return
        }
        
        const startTime = parseResult.date!
        const endTime = new Date(startTime.getTime() + (60 * 60 * 1000))
        
        await state.update({ 
            startTime, 
            endTime,
            fechaOriginal: input,
            fechaFormateada: formatFriendlyDate(startTime),
            step: 'verificando'
        })

        // Verificar disponibilidad
        try {
            await flowDynamic('⏳ Verificando disponibilidad...')
            
            const response = await callGoogleScript({
                checkAvailability: true,
                startTime: startTime.toISOString(),
                endTime: endTime.toISOString()
            })

            if (response.available) {
                await state.update({ step: 'disponible' })
                await flowDynamic(`✅ ¡Perfecto! El horario está disponible:\n\n📅 ${formatFriendlyDate(startTime)}`)
                return gotoFlow(nombreFlow)
            } else {
                await flowDynamic([
                    `❌ El horario "${formatFriendlyDate(startTime)}" ya está ocupado.`,
                    '',
                    '🔄 Por favor intenta con otro horario o día.',
                    'Escribe *reserva* para intentar de nuevo.'
                ])
                await state.clear()
                return
            }
        } catch (error) {
            console.error('Error al verificar disponibilidad:', error)
            await flowDynamic('⚠️ Hubo un error al verificar la disponibilidad. Por favor intenta de nuevo escribiendo *reserva*.')
            await state.clear()
            return
        }
    })

// Flujo step 2: Obtener nombre
const nombreFlow = addKeyword<Provider, Database>(['__nombre_flow__'])
    .addAnswer('👤 Por favor, dime tu nombre completo:', { capture: true },
        async (ctx, { flowDynamic, state, gotoFlow }) => {
            const nombre = ctx.body.trim()
            
            if (['cancelar', 'salir', 'no'].includes(nombre.toLowerCase())) {
                await flowDynamic('❌ Proceso cancelado.')
                await state.clear()
                return
            }
            
            if (nombre.length < 2) {
                await flowDynamic('❌ Por favor ingresa un nombre válido (mínimo 2 caracteres)')
                await state.clear()
                await flowDynamic('Escribe *reserva* para empezar de nuevo.')
                return
            }
            
            await state.update({ nombre })
            return gotoFlow(emailFlow)
        }
    )

// Flujo step 3: Obtener email
const emailFlow = addKeyword<Provider, Database>(['__email_flow__'])
    .addAnswer('📧 ¿Cuál es tu email?', { capture: true },
        async (ctx, { flowDynamic, state, gotoFlow }) => {
            const email = ctx.body.trim()
            
            if (['cancelar', 'salir', 'no'].includes(email.toLowerCase())) {
                await flowDynamic('❌ Proceso cancelado.')
                await state.clear()
                return
            }
            
            if (!isValidEmail(email)) {
                await flowDynamic('❌ Por favor ingresa un email válido (ejemplo: tu@email.com)')
                await state.clear()
                await flowDynamic('Escribe *reserva* para empezar de nuevo.')
                return
            }
            
            await state.update({ email })
            return gotoFlow(motivoFlow)
        }
    )

// Flujo step 4: Obtener motivo
const motivoFlow = addKeyword<Provider, Database>(['__motivo_flow__'])
    .addAnswer('📝 ¿Cuál es el motivo de tu cita?', { capture: true },
        async (ctx, { flowDynamic, state }) => {
            const motivo = ctx.body.trim()
            
            if (['cancelar', 'salir', 'no'].includes(motivo.toLowerCase())) {
                await flowDynamic('❌ Proceso cancelado.')
                await state.clear()
                return
            }
            
            if (motivo.length < 5) {
                await flowDynamic('❌ Por favor proporciona más detalles (mínimo 5 caracteres)')
                await state.clear()
                await flowDynamic('Escribe *reserva* para empezar de nuevo.')
                return
            }
            
            await state.update({ motivo })
            const datos = await state.getMyState()

            await flowDynamic([`
📋 *Resumen de tu cita:*

👤 **Nombre:** ${datos.nombre}
📧 **Email:** ${datos.email}
📅 **Fecha y hora:** ${datos.fechaFormateada}
📝 **Motivo:** ${datos.motivo}

¿Todo está correcto?
Escribe *confirmar* para crear la cita o *cancelar* para abortar
            `])
        }
    )

// Flujo de confirmación
const confirmarFlow = addKeyword<Provider, Database>(['confirmar', 'si', 'sí', 'ok', 'confirmo'])
    .addAnswer('⏳ Creando tu cita...', null,
        async (ctx, { flowDynamic, state }) => {
            const datos = await state.getMyState()
            
            if (!datos.nombre || !datos.email || !datos.startTime || !datos.motivo) {
                await flowDynamic('❌ Faltan datos. Escribe *reserva* para empezar de nuevo.')
                await state.clear()
                return
            }

            try {
                const reservaData = {
                    title: `Cita - ${datos.nombre}`,
                    startTime: datos.startTime.toISOString(),
                    endTime: datos.endTime.toISOString(),
                    description: `Motivo: ${datos.motivo}\nContacto: ${datos.email}\nTeléfono: ${ctx.from}`,
                    email: datos.email
                }

                const response = await callGoogleScript(reservaData)

                if (response.success) {
                    await flowDynamic([`
✅ ¡Cita creada exitosamente!

📅 **Fecha:** ${datos.fechaFormateada}
👤 **Nombre:** ${datos.nombre}
📧 **Confirmación:** Te llegará por email
📱 **WhatsApp:** ${ctx.from}

🎉 ¡Nos vemos pronto!

Escribe *nueva* para otra cita o *ayuda* para más opciones.
                    `])
                    await state.clear()
                    return
                }

                throw new Error(response.message || 'Error al crear la cita')

            } catch (error) {
                console.error('Error al crear cita:', error)
                await flowDynamic('❌ Hubo un error al crear tu cita. Escribe *reserva* para intentar de nuevo.')
                await state.clear()
            }
        }
    )

// Flujo para elegir alternativas
const elegirFlow = addKeyword<Provider, Database>(['1', '2', '3'])
    .addAnswer(null, null, async (ctx, { flowDynamic, state, gotoFlow }) => {
        const myState = await state.getMyState()
        
        // Solo procesar si estamos en el paso de alternativas
        if (myState.step !== 'alternativas') {
            return
        }
        
        try {
            const pick = parseInt(ctx.body.trim(), 10)
            const suggestions = myState.suggestions || []

            if (!suggestions.length) {
                await flowDynamic('❌ No hay sugerencias. Escribe *reserva* para empezar de nuevo.')
                await state.clear()
                return
            }

            const index = pick - 1
            if (isNaN(index) || index < 0 || index >= suggestions.length) {
                await flowDynamic(`❌ Opción inválida. Responde con 1, 2 o 3.`)
                return
            }

            const chosen = suggestions[index]
            const chosenDate = new Date(chosen.start)
            const chosenEnd = new Date(chosen.end)
            
            await state.update({ 
                startTime: chosenDate,
                endTime: chosenEnd,
                fechaFormateada: formatFriendlyDate(chosenDate),
                step: 'disponible'
            })
            
            await flowDynamic(`✅ Has elegido: ${formatFriendlyDate(chosenDate)}`)
            return gotoFlow(nombreFlow)

        } catch (error) {
            console.error('Error al elegir alternativa:', error)
            await flowDynamic('❌ Error al procesar tu selección. Escribe *reserva* para empezar de nuevo.')
            await state.clear()
        }
    })

// Flujo de cancelación
const cancelarFlow = addKeyword<Provider, Database>(['cancelar', 'no', 'abortar'])
    .addAnswer('❌ Proceso cancelado', null, async (ctx, { state }) => {
        await state.clear()
    })
    .addAnswer('Escribe *reserva* cuando quieras agendar una cita.')



// Flujo para nueva reserva
const nuevaFlow = addKeyword<Provider, Database>(['nueva', 'otro'])
    .addAnswer('📅 ¡Hagamos una nueva reserva!', null, async (ctx, { gotoFlow, state }) => {
        await state.clear()
        return gotoFlow(reservaFlow)
    })

const main = async () => {
    const adapterFlow = createFlow([
        welcomeFlow,
        reservaFlow,
        nombreFlow,
        emailFlow,
        motivoFlow,
        confirmarFlow,
        elegirFlow,
        cancelarFlow,
        nuevaFlow
    ])

    const adapterProvider = createProvider(Provider)
    const adapterDB = new Database()

    const { handleCtx, httpServer } = await createBot({
        flow: adapterFlow,
        provider: adapterProvider,
        database: adapterDB,
    })

    httpServer(+PORT)
    console.log(`🤖 Bot iniciado en puerto ${PORT}`)
    console.log(`⏰ Zona horaria: Bolivia (UTC-4)`)
}

main().catch(console.error)